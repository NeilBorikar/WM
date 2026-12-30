import { ROLES } from "../../config/constants.js";
import { AppError } from "../../utils/AppError.js";
import {
  buildDateRangeFilter,
  getBusinessYear,
  parseBoundaryDate,
  toBusinessDateKey,
} from "../../utils/dateRange.js";
import { paiseToRupees, rupeesToPaise } from "../../utils/money.js";
import {
  cleanDisplayName,
  escapeCsvCell,
  escapeRegex,
  toObjectId,
} from "../../utils/normalize.js";

/**
 * Expense Service
 * Core daily ledger supporting inline category creation, integer-paise math,
 * date-wise grouping, category drill-down logs, soft deletion, restore, and
 * safe CSV export.
 */
export function createExpenseService({ ExpenseModel, categoryService, env }) {
  const tzOffset = env.BUSINESS_TZ_OFFSET_MINUTES;

  function formatExpense(doc) {
    return {
      id: String(doc._id),
      ownerId: String(doc.ownerId),
      categoryId: String(doc.categoryId),
      categoryName: doc.categoryNameSnapshot,
      itemName: doc.itemName,
      quantity: doc.quantity ?? null,
      unit: doc.unit ?? null,
      amount: paiseToRupees(doc.amountPaise),
      amountPaise: doc.amountPaise,
      expenseDate: doc.expenseDate,
      dateKey: toBusinessDateKey(doc.expenseDate, tzOffset),
      seasonYear: doc.seasonYear,
      paymentMode: doc.paymentMode,
      vendorName: doc.vendorName ?? null,
      notes: doc.notes ?? null,
      receiptUrl: doc.receiptUrl ?? null,
      addedBy: {
        id: String(doc.addedBy),
        name: doc.addedByNameSnapshot,
        role: doc.addedByRole,
      },
      isDeleted: Boolean(doc.isDeleted),
      deletedAt: doc.deletedAt ?? null,
      createdAt: doc.createdAt ?? null,
      updatedAt: doc.updatedAt ?? null,
    };
  }

  function groupItemsByDate(formattedItems) {
    const groups = new Map();
    for (const item of formattedItems) {
      if (!groups.has(item.dateKey)) {
        groups.set(item.dateKey, {
          date: item.dateKey,
          totalPaise: 0,
          count: 0,
          entries: [],
        });
      }
      const g = groups.get(item.dateKey);
      g.totalPaise += item.amountPaise;
      g.count += 1;
      g.entries.push(item);
    }

    return Array.from(groups.values()).map((g) => ({
      date: g.date,
      totalSpent: paiseToRupees(g.totalPaise),
      totalSpentPaise: g.totalPaise,
      count: g.count,
      entries: g.entries,
    }));
  }

  function buildFilter(ownerId, query) {
    const ownerOid = toObjectId(ownerId);
    const filter = { ownerId: ownerOid };
    if (!query.includeDeleted) filter.isDeleted = false;

    if (query.categoryId) filter.categoryId = toObjectId(query.categoryId);
    if (query.seasonYear) filter.seasonYear = query.seasonYear;
    if (query.paymentMode) filter.paymentMode = query.paymentMode;
    if (query.addedBy) filter.addedBy = toObjectId(query.addedBy);

    const dateRange = buildDateRangeFilter(query.from, query.to, tzOffset);
    if (dateRange) filter.expenseDate = dateRange;

    if (query.q) {
      const regex = new RegExp(escapeRegex(cleanDisplayName(query.q)), "i");
      filter.$or = [
        { itemName: regex },
        { categoryNameSnapshot: regex },
        { vendorName: regex },
        { notes: regex },
      ];
    }

    return filter;
  }

  /**
   * Creates an expense. Accepts either `categoryId` OR inline `categoryName`
   * (auto-creating/restoring the category if it doesn't exist yet).
   */
  async function createExpense({ ownerId, actor, payload }) {
    const ownerOid = toObjectId(ownerId);
    const category = await categoryService.resolveCategoryForExpense(ownerOid, actor.id, {
      categoryId: payload.categoryId,
      categoryName: payload.categoryName,
    });

    const expenseDate = payload.expenseDate
      ? parseBoundaryDate(payload.expenseDate, "start", tzOffset)
      : new Date();
    const seasonYear = payload.seasonYear || getBusinessYear(expenseDate, tzOffset);
    const amountPaise = rupeesToPaise(payload.amount);

    const doc = await ExpenseModel.create({
      ownerId: ownerOid,
      categoryId: category._id,
      categoryNameSnapshot: category.name,
      itemName: cleanDisplayName(payload.itemName),
      quantity: payload.quantity ?? null,
      unit: payload.unit ? cleanDisplayName(payload.unit) : null,
      amountPaise,
      amount: paiseToRupees(amountPaise),
      expenseDate,
      seasonYear,
      paymentMode: payload.paymentMode || "cash",
      vendorName: payload.vendorName ? cleanDisplayName(payload.vendorName) : null,
      notes: payload.notes ? String(payload.notes).trim() : null,
      receiptUrl: payload.receiptUrl ?? null,
      addedBy: toObjectId(actor.id),
      addedByNameSnapshot: actor.name,
      addedByRole: actor.role,
    });

    await categoryService.recordCategoryUsage(category._id);
    return formatExpense(doc);
  }

  async function listExpenses(ownerId, query) {
    const filter = buildFilter(ownerId, query);
    const sortDir = query.sortOrder === "asc" ? 1 : -1;
    const skip = (query.page - 1) * query.limit;

    const [docs, total, totalsAgg] = await Promise.all([
      ExpenseModel.find(filter)
        .sort({ expenseDate: sortDir, createdAt: sortDir })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      ExpenseModel.countDocuments(filter),
      ExpenseModel.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalPaise: { $sum: "$amountPaise" },
            count: { $sum: 1 },
            avgPaise: { $avg: "$amountPaise" },
          },
        },
      ]),
    ]);

    const items = docs.map(formatExpense);
    const aggRow = totalsAgg[0] || { totalPaise: 0, count: 0, avgPaise: 0 };

    return {
      items,
      groupedByDate: query.groupBy === "date" ? groupItemsByDate(items) : undefined,
      summary: {
        totalSpent: paiseToRupees(aggRow.totalPaise),
        totalSpentPaise: aggRow.totalPaise,
        expenseCount: aggRow.count,
        averageExpense: paiseToRupees(Math.round(aggRow.avgPaise || 0)),
      },
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
        hasNextPage: skip + docs.length < total,
        hasPrevPage: query.page > 1,
      },
    };
  }

  /**
   * Category drill-down endpoint backing: "when they open a particular category,
   * all expenses until now should be visible with date-wise logs".
   */
  async function getExpensesForCategory(ownerId, categoryId, query) {
    const category = await categoryService.getCategoryById(ownerId, categoryId);
    const listResult = await listExpenses(ownerId, {
      ...query,
      categoryId,
      groupBy: "date",
    });

    return {
      payload: {
        category,
        summary: listResult.summary,
        dateLogs: listResult.groupedByDate,
      },
      meta: listResult.pagination,
    };
  }

  async function getExpenseById(ownerId, expenseId) {
    const doc = await ExpenseModel.findOne({
      _id: toObjectId(expenseId),
      ownerId: toObjectId(ownerId),
    }).lean();
    if (!doc) {
      throw AppError.notFound("Expense record not found.");
    }
    return formatExpense(doc);
  }

  async function updateExpense({ ownerId, actor, expenseId, updates }) {
    const ownerOid = toObjectId(ownerId);
    const doc = await ExpenseModel.findOne({
      _id: toObjectId(expenseId),
      ownerId: ownerOid,
      isDeleted: false,
    });
    if (!doc) {
      throw AppError.notFound("Expense record not found.");
    }

    if (updates.categoryId || updates.categoryName) {
      const cat = await categoryService.resolveCategoryForExpense(ownerOid, actor.id, {
        categoryId: updates.categoryId,
        categoryName: updates.categoryName,
      });
      if (String(cat._id) !== String(doc.categoryId)) {
        await categoryService.recordCategoryUsage(cat._id);
      }
      doc.categoryId = cat._id;
      doc.categoryNameSnapshot = cat.name;
    }

    if (updates.itemName !== undefined) doc.itemName = cleanDisplayName(updates.itemName);
    if (updates.quantity !== undefined) doc.quantity = updates.quantity;
    if (updates.unit !== undefined) doc.unit = updates.unit ? cleanDisplayName(updates.unit) : null;
    if (updates.amount !== undefined) {
      const paise = rupeesToPaise(updates.amount);
      doc.amountPaise = paise;
      doc.amount = paiseToRupees(paise);
    }
    if (updates.expenseDate !== undefined) {
      doc.expenseDate = parseBoundaryDate(updates.expenseDate, "start", tzOffset);
      if (updates.seasonYear === undefined) {
        doc.seasonYear = getBusinessYear(doc.expenseDate, tzOffset);
      }
    }
    if (updates.seasonYear !== undefined) doc.seasonYear = updates.seasonYear;
    if (updates.paymentMode !== undefined) doc.paymentMode = updates.paymentMode;
    if (updates.vendorName !== undefined) {
      doc.vendorName = updates.vendorName ? cleanDisplayName(updates.vendorName) : null;
    }
    if (updates.notes !== undefined) doc.notes = updates.notes ? String(updates.notes).trim() : null;
    if (updates.receiptUrl !== undefined) doc.receiptUrl = updates.receiptUrl;

    doc.updatedBy = toObjectId(actor.id);
    await doc.save();

    return formatExpense(doc);
  }

  /**
   * Soft-deletes an expense entry for safe audit retention.
   * Managers may delete only entries they themselves created; owners can delete any.
   */
  async function softDeleteExpense({ ownerId, actor, expenseId }) {
    const doc = await ExpenseModel.findOne({
      _id: toObjectId(expenseId),
      ownerId: toObjectId(ownerId),
      isDeleted: false,
    });
    if (!doc) {
      throw AppError.notFound("Expense record not found.");
    }

    if (actor.role === ROLES.MANAGER && String(doc.addedBy) !== String(actor.id)) {
      throw AppError.forbidden(
        "Managers can only delete expenses they added. Contact the workshop owner."
      );
    }

    doc.isDeleted = true;
    doc.deletedAt = new Date();
    doc.deletedBy = toObjectId(actor.id);
    await doc.save();
    return formatExpense(doc);
  }

  async function restoreExpense({ ownerId, actor, expenseId }) {
    const doc = await ExpenseModel.findOne({
      _id: toObjectId(expenseId),
      ownerId: toObjectId(ownerId),
      isDeleted: true,
    });
    if (!doc) {
      throw AppError.notFound("Deleted expense record not found.");
    }

    doc.isDeleted = false;
    doc.deletedAt = null;
    doc.deletedBy = null;
    doc.updatedBy = toObjectId(actor.id);
    await doc.save();
    return formatExpense(doc);
  }

  async function exportExpensesCsv(ownerId, query) {
    const filter = buildFilter(ownerId, { ...query, includeDeleted: false });
    const docs = await ExpenseModel.find(filter)
      .sort({ expenseDate: -1, createdAt: -1 })
      .limit(10000)
      .lean();

    const header = [
      "Date",
      "Season Year",
      "Category",
      "Item",
      "Quantity",
      "Unit",
      "Amount (INR)",
      "Payment Mode",
      "Vendor",
      "Added By",
      "Notes",
    ].join(",");

    const lines = docs.map((d) =>
      [
        toBusinessDateKey(d.expenseDate, tzOffset),
        d.seasonYear,
        d.categoryNameSnapshot,
        d.itemName,
        d.quantity ?? "",
        d.unit ?? "",
        paiseToRupees(d.amountPaise).toFixed(2),
        d.paymentMode,
        d.vendorName ?? "",
        d.addedByNameSnapshot,
        d.notes ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    return [header, ...lines].join("\n");
  }

  return {
    createExpense,
    listExpenses,
    getExpensesForCategory,
    getExpenseById,
    updateExpense,
    softDeleteExpense,
    restoreExpense,
    exportExpensesCsv,
  };
}
