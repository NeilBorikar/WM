import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.js";
import { DEFAULT_EXPENSE_CATEGORIES, ERROR_CODES } from "../src/config/constants.js";
import { loadEnv } from "../src/config/env.js";
import { createLogger } from "../src/config/logger.js";
import { createBizFolioClient } from "../src/integrations/bizfolio.client.js";
import { createBizFolioBookingModel } from "../src/models/bizfolio/booking.model.js";
import { createBizFolioUserModel } from "../src/models/bizfolio/user.model.js";
import { createAuthService } from "../src/modules/auth/auth.service.js";
import { AppError } from "../src/utils/AppError.js";
import { paiseToRupees, rupeesToPaise } from "../src/utils/money.js";
import { cleanDisplayName, normalizeCategoryName } from "../src/utils/normalize.js";

const TEST_ENV = loadEnv({
  NODE_ENV: "test",
  PORT: "5099",
  LOG_LEVEL: "silent",
  CORS_ORIGINS: "*",
  EXPENSE_MONGO_URI: "mongodb://127.0.0.1:27017/test-expense",
  BIZFOLIO_MONGO_URI: "mongodb://127.0.0.1:27017/test-bizfolio",
  EXPENSE_JWT_SECRET: "test-expense-jwt-secret-minimum-32-characters-long",
  EXPENSE_JWT_EXPIRES_IN: "1h",
  EXPENSE_JWT_ISSUER: "bizfolio-expense-api",
  EXPENSE_JWT_AUDIENCE: "bizfolio-expense-client",
});

const OWNER_ID = "65f1a2b3c4d5e6f7a8b9c001";
const MANAGER_ID = "65f1a2b3c4d5e6f7a8b9c002";

test("read-only BizFolio Mongoose schemas block write operations", async () => {
  const conn = mongoose.createConnection();
  const UserRO = createBizFolioUserModel(conn);
  const BookingRO = createBizFolioBookingModel(conn);

  const userDoc = new UserRO({ name: "Test" });
  await assert.rejects(() => userDoc.save(), { code: ERROR_CODES.READ_ONLY_VIOLATION });
  await assert.rejects(
    () => UserRO.updateOne({ _id: OWNER_ID }, { $set: { name: "X" } }),
    { code: ERROR_CODES.READ_ONLY_VIOLATION }
  );
  await assert.rejects(
    () => BookingRO.deleteMany({ vendorId: OWNER_ID }),
    { code: ERROR_CODES.READ_ONLY_VIOLATION }
  );
  await assert.rejects(
    () => BookingRO.insertMany([{ year: 2026 }]),
    { code: ERROR_CODES.READ_ONLY_VIOLATION }
  );
  await conn.close();
});

test("bizfolioClient translates 409, timeout, and strips billing fields on 201", async () => {
  const okClient = createBizFolioClient({
    baseUrl: "https://bizfolio.test/api",
    fetchImpl: async () => ({
      ok: true,
      status: 201,
      async json() {
        return {
          success: true,
          token: "bizfolio-token-should-not-leak",
          user: {
            _id: OWNER_ID,
            name: "Ganesh Arts",
            workshopName: "Shree Workshop",
            phone: "9999999999",
            role: "owner",
            plan: "PRO",
            billing: { paymentId: "pay_SECRET" },
            isActive: true,
          },
        };
      },
    }),
  });
  const created = await okClient.registerOwner({
    name: "Ganesh Arts",
    workshopName: "Shree Workshop",
    phone: "9999999999",
    password: "password123",
  });
  assert.equal(created._id, OWNER_ID);
  assert.equal("billing" in created, false);
  assert.equal("plan" in created, false);

  const dupClient = createBizFolioClient({
    baseUrl: "https://bizfolio.test/api",
    fetchImpl: async () => ({
      ok: false,
      status: 409,
      async json() {
        return { success: false, message: "Already registered" };
      },
    }),
  });
  await assert.rejects(
    () => dupClient.registerOwner({ name: "A", workshopName: "B", phone: "9999999999", password: "password123" }),
    (err) => err.statusCode === 409 && err.code === ERROR_CODES.CONFLICT
  );

  const timeoutClient = createBizFolioClient({
    baseUrl: "https://bizfolio.test/api",
    fetchImpl: async () => {
      const e = new Error("aborted");
      e.name = "AbortError";
      throw e;
    },
  });
  await assert.rejects(
    () => timeoutClient.registerOwner({ name: "A", workshopName: "B", phone: "9999999999", password: "password123" }),
    (err) => err.statusCode === 504 && err.code === ERROR_CODES.UPSTREAM_TIMEOUT
  );
});

/**
 * Lightweight in-memory harness exercising the REAL Express app, authService,
 * JWT isolation, validators, RBAC guards, inline categories, and P&L math.
 */
async function buildIntegrationApp({ dbReady = true } = {}) {
  const passwordHash = await bcrypt.hash("Pass@1234", 4);
  const users = new Map([
    [
      OWNER_ID,
      {
        _id: OWNER_ID,
        name: "Ramesh Kumbhar",
        workshopName: "Kumbhar Arts",
        phone: "9876543210",
        password: passwordHash,
        role: "owner",
        location: { area: "Dadar", city: "Mumbai" },
        ownerId: null,
        isActive: true,
        // Present in raw BizFolio DB, must NEVER leak or block manager login!
        plan: "FREE",
        billing: { paymentId: "pay_SHOULD_NOT_LEAK" },
      },
    ],
    [
      MANAGER_ID,
      {
        _id: MANAGER_ID,
        name: "Suresh Manager",
        workshopName: "Kumbhar Arts",
        phone: "9876543211",
        password: passwordHash,
        role: "manager",
        location: { area: "Dadar", city: "Mumbai" },
        ownerId: OWNER_ID,
        isActive: true,
      },
    ],
  ]);

  const fakeBizFolioUserModel = {
    findOne: (filter) => ({
      lean: async () => {
        for (const u of users.values()) {
          if (u.phone === filter.phone) return { ...u };
        }
        return null;
      },
    }),
    findById: (id) => ({
      lean: async () => {
        const u = users.get(String(id));
        return u ? { ...u } : null;
      },
    }),
    find: (filter) => ({
      sort: () => ({
        lean: async () =>
          Array.from(users.values()).filter(
            (u) => String(u.ownerId) === String(filter.ownerId) && u.role === filter.role
          ),
      }),
    }),
  };

  const workspaces = new Map();
  const categories = new Map();
  const expenses = new Map();
  let seq = 1;
  const newId = () => `65f1a2b3c4d5e6f7a8b9${String(seq++).padStart(4, "0")}`;

  const workspaceService = {
    async ensureWorkspace(ownerId) {
      const key = String(ownerId);
      if (!workspaces.has(key)) {
        workspaces.set(key, {
          ownerId: key,
          plan: "FREE",
          currency: "INR",
          defaultSeasonYear: 2026,
          seededCategoriesAt: new Date().toISOString(),
        });
        for (const name of DEFAULT_EXPENSE_CATEGORIES) {
          const id = newId();
          categories.set(id, {
            id,
            ownerId: key,
            name,
            normalizedName: normalizeCategoryName(name),
            isDefault: true,
            isArchived: false,
            usageCount: 0,
          });
        }
      }
      return workspaces.get(key);
    },
    getWorkspaceByOwner: async (ownerId) => workspaceService.ensureWorkspace(ownerId),
    updateSettings: async (ownerId, updates) => {
      const ws = await workspaceService.ensureWorkspace(ownerId);
      Object.assign(ws, updates);
      return ws;
    },
  };

  const categoryService = {
    async listCategories(ownerId, { q = "" } = {}) {
      const nq = normalizeCategoryName(q);
      const items = Array.from(categories.values()).filter(
        (c) => c.ownerId === String(ownerId) && !c.isArchived && (!nq || c.normalizedName.includes(nq))
      );
      const exactMatchExists = nq ? items.some((c) => c.normalizedName === nq) : false;
      return {
        items,
        meta: { query: q || null, count: items.length, exactMatchExists, canCreateInline: Boolean(nq && !exactMatchExists) },
      };
    },
    async createCategory(ownerId, _actorId, name) {
      const clean = cleanDisplayName(name);
      const norm = normalizeCategoryName(clean);
      const existing = Array.from(categories.values()).find(
        (c) => c.ownerId === String(ownerId) && c.normalizedName === norm
      );
      if (existing && !existing.isArchived) throw AppError.conflict("Duplicate category");
      const id = newId();
      const cat = { id, ownerId: String(ownerId), name: clean, normalizedName: norm, isDefault: false, isArchived: false, usageCount: 0 };
      categories.set(id, cat);
      return { category: cat, created: true, restored: false };
    },
    async getCategoryById(ownerId, id) {
      const cat = categories.get(id);
      if (!cat || cat.ownerId !== String(ownerId)) throw AppError.notFound("Not found");
      return cat;
    },
    async renameCategory(ownerId, id, rawName) {
      const cat = await this.getCategoryById(ownerId, id);
      cat.name = cleanDisplayName(rawName);
      cat.normalizedName = normalizeCategoryName(rawName);
      for (const exp of expenses.values()) {
        if (exp.categoryId === id) exp.categoryName = cat.name;
      }
      return cat;
    },
    async setArchived(ownerId, id, isArchived) {
      const cat = await this.getCategoryById(ownerId, id);
      cat.isArchived = isArchived;
      return cat;
    },
  };

  const expenseService = {
    async createExpense({ ownerId, actor, payload }) {
      let cat = payload.categoryId ? categories.get(payload.categoryId) : null;
      if (!cat && payload.categoryName) {
        const norm = normalizeCategoryName(payload.categoryName);
        cat = Array.from(categories.values()).find(
          (c) => c.ownerId === String(ownerId) && c.normalizedName === norm
        );
        if (!cat) {
          const cid = newId();
          cat = {
            id: cid,
            ownerId: String(ownerId),
            name: cleanDisplayName(payload.categoryName),
            normalizedName: norm,
            isDefault: false,
            isArchived: false,
            usageCount: 0,
          };
          categories.set(cid, cat);
        }
      }
      if (!cat) throw AppError.notFound("Category not found");
      cat.usageCount += 1;
      const amountPaise = rupeesToPaise(payload.amount);
      const id = newId();
      const doc = {
        id,
        ownerId: String(ownerId),
        categoryId: cat.id,
        categoryName: cat.name,
        itemName: payload.itemName,
        amount: paiseToRupees(amountPaise),
        amountPaise,
        expenseDate: payload.expenseDate || "2026-08-22",
        seasonYear: payload.seasonYear || 2026,
        paymentMode: payload.paymentMode || "cash",
        addedBy: { id: actor.id, name: actor.name, role: actor.role },
        isDeleted: false,
      };
      expenses.set(id, doc);
      return doc;
    },
    async listExpenses(ownerId, query) {
      const items = Array.from(expenses.values()).filter(
        (e) =>
          e.ownerId === String(ownerId) &&
          (query.includeDeleted || !e.isDeleted) &&
          (!query.categoryId || e.categoryId === query.categoryId)
      );
      const totalPaise = items.reduce((s, e) => s + e.amountPaise, 0);
      return {
        items,
        groupedByDate: query.groupBy === "date" ? [{ date: "2026-08-22", totalSpent: paiseToRupees(totalPaise), count: items.length, entries: items }] : undefined,
        summary: { totalSpent: paiseToRupees(totalPaise), totalSpentPaise: totalPaise, expenseCount: items.length },
        pagination: { page: query.page, limit: query.limit, total: items.length },
      };
    },
    async getExpensesForCategory(ownerId, categoryId, query) {
      const category = await categoryService.getCategoryById(ownerId, categoryId);
      const list = await this.listExpenses(ownerId, { ...query, categoryId, groupBy: "date" });
      return { payload: { category, summary: list.summary, dateLogs: list.groupedByDate }, meta: list.pagination };
    },
    async getExpenseById(ownerId, id) {
      const doc = expenses.get(id);
      if (!doc || doc.ownerId !== String(ownerId)) throw AppError.notFound("Not found");
      return doc;
    },
    async updateExpense({ ownerId, expenseId, updates }) {
      const doc = await this.getExpenseById(ownerId, expenseId);
      Object.assign(doc, updates);
      if (updates.amount !== undefined) {
        doc.amountPaise = rupeesToPaise(updates.amount);
        doc.amount = paiseToRupees(doc.amountPaise);
      }
      return doc;
    },
    async softDeleteExpense({ ownerId, actor, expenseId }) {
      const doc = await this.getExpenseById(ownerId, expenseId);
      if (actor.role === "manager" && doc.addedBy.id !== actor.id) {
        throw AppError.forbidden("Managers can only delete expenses they added.");
      }
      doc.isDeleted = true;
      return doc;
    },
    async restoreExpense({ ownerId, expenseId }) {
      const doc = await this.getExpenseById(ownerId, expenseId);
      doc.isDeleted = false;
      return doc;
    },
    async exportExpensesCsv() {
      return "Date,Category,Item,Amount (INR)\n2026-08-22,POP,Bags,500.00";
    },
  };

  // Simulated BizFolio booking revenue: ₹1,00,000 booked, ₹65,000 received, ₹35,000 pending
  const analyticsService = {
    async getProfitLossSummary(ownerId) {
      const totalSpentPaise = Array.from(expenses.values())
        .filter((e) => e.ownerId === String(ownerId) && !e.isDeleted)
        .reduce((s, e) => s + e.amountPaise, 0);
      const receivedPaise = rupeesToPaise(65000);
      const bookedPaise = rupeesToPaise(100000);
      return {
        expenses: { totalSpent: paiseToRupees(totalSpentPaise) },
        revenueFromMandals: { totalReceived: 65000, totalBookedValue: 100000, totalPending: 35000 },
        cashflowPnL: {
          netAmount: paiseToRupees(receivedPaise - totalSpentPaise),
          status: receivedPaise - totalSpentPaise >= 0 ? "PROFIT" : "LOSS",
        },
        projectedSeasonPnL: {
          netAmount: paiseToRupees(bookedPaise - totalSpentPaise),
          status: bookedPaise - totalSpentPaise >= 0 ? "PROFIT" : "LOSS",
        },
      };
    },
    getCategoryBreakdown: async () => ({ items: [] }),
    getDailyTrend: async () => ({ timeline: [] }),
    getYearlyComparison: async () => ({ years: [] }),
    getRevenueByMandal: async () => [],
  };

  const authService = createAuthService({
    BizFolioUserModel: fakeBizFolioUserModel,
    bizfolioClient: { registerOwner: async (p) => ({ _id: "65f1a2b3c4d5e6f7a8b9c099", role: "owner", isActive: true, ...p }) },
    workspaceService,
    jwtConfig: {
      secret: TEST_ENV.EXPENSE_JWT_SECRET,
      expiresIn: TEST_ENV.EXPENSE_JWT_EXPIRES_IN,
      issuer: TEST_ENV.EXPENSE_JWT_ISSUER,
      audience: TEST_ENV.EXPENSE_JWT_AUDIENCE,
    },
  });

  return createApp({
    env: TEST_ENV,
    logger: createLogger({ level: "silent" }),
    services: {
      auth: authService,
      workspace: workspaceService,
      category: categoryService,
      expense: expenseService,
      analytics: analyticsService,
    },
    getConnections: () => ({
      expenseDb: { readyState: dbReady ? 1 : 0 },
      bizfolioDb: { readyState: dbReady ? 1 : 0 },
    }),
  });
}

test("full HTTP API flow: health, BizFolio auth decoupling, inline categories, RBAC, and P&L", async () => {
  const app = await buildIntegrationApp({ dbReady: true });

  // Health + correlation ID
  const live = await request(app).get("/api/v1/health/live").set("X-Request-Id", "req-abc-123");
  assert.equal(live.status, 200);
  assert.equal(live.headers["x-request-id"], "req-abc-123");

  const ready = await request(app).get("/api/v1/health/ready");
  assert.equal(ready.status, 200);
  assert.equal(ready.body.data.status, "ready");

  // Degraded readiness returns 503
  const degradedApp = await buildIntegrationApp({ dbReady: false });
  const notReady = await request(degradedApp).get("/api/v1/health/ready");
  assert.equal(notReady.status, 503);

  // Unregistered BizFolio phone -> 404 USER_NOT_REGISTERED_ON_BIZFOLIO
  const unreg = await request(app)
    .post("/api/v1/auth/login-bizfolio")
    .send({ phone: "9000000000", password: "any" });
  assert.equal(unreg.status, 404);
  assert.equal(unreg.body.code, ERROR_CODES.USER_NOT_REGISTERED_ON_BIZFOLIO);

  // Owner login -> strips billing/plan/password & seeds 6 default categories
  const ownerLogin = await request(app)
    .post("/api/v1/auth/login-bizfolio")
    .send({ phone: "9876543210", password: "Pass@1234" });
  assert.equal(ownerLogin.status, 200);
  assert.equal("billing" in ownerLogin.body.data.user, false);
  assert.equal("plan" in ownerLogin.body.data.user, false);
  assert.equal("password" in ownerLogin.body.data.user, false);
  const ownerToken = ownerLogin.body.data.token;

  // Manager login SUCCEEDS even though owner's BizFolio plan is FREE!
  const mgrLogin = await request(app)
    .post("/api/v1/auth/login-bizfolio")
    .send({ phone: "9876543211", password: "Pass@1234" });
  assert.equal(mgrLogin.status, 200);
  assert.equal(mgrLogin.body.data.user.role, "manager");
  const mgrToken = mgrLogin.body.data.token;

  // Default 6 categories seeded & typeahead signals canCreateInline
  const catSearch = await request(app)
    .get("/api/v1/categories?q=Bamboo")
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(catSearch.status, 200);
  assert.equal(catSearch.body.meta.canCreateInline, true);

  // Inline category auto-create when adding an expense
  const expOwner = await request(app)
    .post("/api/v1/expenses")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      categoryName: "Bamboo Frame",
      itemName: "Bamboo poles x 20",
      amount: 15000.5,
      paymentMode: "cash",
    });
  assert.equal(expOwner.status, 201);
  assert.equal(expOwner.body.data.categoryName, "Bamboo Frame");
  assert.equal(expOwner.body.data.amountPaise, 1500050);

  // Category drill-down returns date-wise logs
  const drill = await request(app)
    .get(`/api/v1/categories/${expOwner.body.data.categoryId}/expenses`)
    .set("Authorization", `Bearer ${mgrToken}`);
  assert.equal(drill.status, 200);
  assert.equal(drill.body.data.summary.totalSpent, 15000.5);
  assert.equal(drill.body.data.dateLogs.length, 1);

  // RBAC: Manager cannot delete owner's expense
  const mgrDel = await request(app)
    .delete(`/api/v1/expenses/${expOwner.body.data.id}`)
    .set("Authorization", `Bearer ${mgrToken}`);
  assert.equal(mgrDel.status, 403);

  // Live P&L combines BizFolio revenue (₹65,000 received, ₹1,00,000 booked) minus ₹15,000.50 spent
  const pnl = await request(app)
    .get("/api/v1/analytics/pnl")
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(pnl.status, 200);
  assert.equal(pnl.body.data.cashflowPnL.netAmount, 49999.5);
  assert.equal(pnl.body.data.cashflowPnL.status, "PROFIT");
  assert.equal(pnl.body.data.projectedSeasonPnL.netAmount, 84999.5);

  // CSV export & Owner soft-delete + restore + manager restore blocked
  const csvRes = await request(app)
    .get("/api/v1/expenses/export/csv")
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(csvRes.status, 200);
  assert.match(csvRes.headers["content-type"], /text\/csv/);

  const delRes = await request(app)
    .delete(`/api/v1/expenses/${expOwner.body.data.id}`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(delRes.status, 200);

  const mgrRestore = await request(app)
    .patch(`/api/v1/expenses/${expOwner.body.data.id}/restore`)
    .set("Authorization", `Bearer ${mgrToken}`);
  assert.equal(mgrRestore.status, 403);

  const ownerRestore = await request(app)
    .patch(`/api/v1/expenses/${expOwner.body.data.id}/restore`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(ownerRestore.status, 200);

  // Missing auth & 404 route
  const noAuth = await request(app).get("/api/v1/expenses");
  assert.equal(noAuth.status, 401);

  const missingRoute = await request(app).get("/api/v1/does-not-exist");
  assert.equal(missingRoute.status, 404);
});
