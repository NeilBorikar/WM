import http from "node:http";
import { createApp } from "./app.js";
import { connectDatabases, disconnectDatabases } from "./config/database.js";
import { getEnv } from "./config/env.js";
import { createLogger } from "./config/logger.js";
import { createBizFolioClient } from "./integrations/bizfolio.client.js";
import { buildModels } from "./models/index.js";
import { createAnalyticsService } from "./modules/analytics/analytics.service.js";
import { createRevenueService } from "./modules/analytics/revenue.service.js";
import { createAuthService } from "./modules/auth/auth.service.js";
import { createCategoryService } from "./modules/categories/category.service.js";
import { createExpenseService } from "./modules/expenses/expense.service.js";
import { createWorkspaceService } from "./modules/workspaces/workspace.service.js";

/**
 * Wires all dependencies cleanly (Composition Root), connects both MongoDB
 * databases, starts the HTTP server, and registers graceful shutdown hooks.
 */
async function bootstrap() {
  const env = getEnv();
  const logger = createLogger({
    level: env.LOG_LEVEL,
    pretty: !env.IS_PROD && !env.IS_TEST,
  });

  logger.info({ env: env.NODE_ENV, port: env.PORT }, "Starting BizFolio Expense Backend...");

  const connections = await connectDatabases({
    expenseUri: env.EXPENSE_MONGO_URI,
    bizfolioUri: env.BIZFOLIO_MONGO_URI,
    logger,
  });

  const models = buildModels(connections);
  const bizfolioClient = createBizFolioClient({
    baseUrl: env.BIZFOLIO_API_BASE_URL,
    timeoutMs: env.BIZFOLIO_API_TIMEOUT_MS,
    logger,
  });

  const jwtConfig = {
    secret: env.EXPENSE_JWT_SECRET,
    expiresIn: env.EXPENSE_JWT_EXPIRES_IN,
    issuer: env.EXPENSE_JWT_ISSUER,
    audience: env.EXPENSE_JWT_AUDIENCE,
  };

  // Assemble domain services
  const workspaceService = createWorkspaceService({
    WorkspaceModel: models.expense.Workspace,
    CategoryModel: models.expense.Category,
    env,
  });

  const authService = createAuthService({
    BizFolioUserModel: models.bizfolio.User,
    bizfolioClient,
    workspaceService,
    jwtConfig,
  });

  const categoryService = createCategoryService({
    CategoryModel: models.expense.Category,
    ExpenseModel: models.expense.Expense,
  });

  const expenseService = createExpenseService({
    ExpenseModel: models.expense.Expense,
    categoryService,
    env,
  });

  const revenueService = createRevenueService({
    BizFolioBookingModel: models.bizfolio.Booking,
    BizFolioMandalModel: models.bizfolio.Mandal,
    env,
  });

  const analyticsService = createAnalyticsService({
    ExpenseModel: models.expense.Expense,
    revenueService,
    env,
  });

  const app = createApp({
    env,
    logger,
    services: {
      auth: authService,
      workspace: workspaceService,
      category: categoryService,
      expense: expenseService,
      analytics: analyticsService,
    },
    getConnections: () => connections,
  });

  const server = http.createServer(app);
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "BizFolio Expense Backend is ready to accept traffic");
  });

  // ── Graceful Shutdown ──────────────────────────────────────────────────────
  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutdown signal received — closing gracefully");

    const forceExitTimer = setTimeout(() => {
      logger.error("Graceful shutdown timed out — forcing exit");
      process.exit(1);
    }, 10000);
    forceExitTimer.unref();

    server.close(async () => {
      await disconnectDatabases(connections, logger);
      logger.info("All connections closed cleanly. Exiting.");
      process.exit(0);
    });
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) => {
    logger.error({ err: reason }, "Unhandled Promise Rejection");
    shutdown("unhandledRejection");
  });
  process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "Uncaught Exception");
    shutdown("uncaughtException");
  });
}

bootstrap().catch((err) => {
  console.error("Fatal bootstrap error:", err);
  process.exit(1);
});
