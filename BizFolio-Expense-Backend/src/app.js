import compression from "compression";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { createAuthenticate } from "./middleware/authenticate.js";
import { createErrorHandler } from "./middleware/errorHandler.js";
import { createHttpLogger } from "./middleware/httpLogger.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { createRateLimiters } from "./middleware/rateLimiters.js";
import { requestIdMiddleware } from "./middleware/requestId.js";
import { createAnalyticsController } from "./modules/analytics/analytics.controller.js";
import { createAuthController } from "./modules/auth/auth.controller.js";
import { createCategoryController } from "./modules/categories/category.controller.js";
import { createExpenseController } from "./modules/expenses/expense.controller.js";
import { createHealthController } from "./modules/health/health.controller.js";
import { createWorkspaceController } from "./modules/workspaces/workspace.controller.js";
import { createApiV1Router } from "./routes/index.js";

/**
 * Pure Express application factory.
 * Accepts injected `{ env, logger, services, getConnections }` so the exact
 * production middleware/router graph can be exercised directly in tests.
 */
export function createApp({ env, logger, services, getConnections }) {
  const app = express();

  // Required behind Render / Nginx / load balancers for accurate client IP rate limits
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  // ── Core Security & Observability Pipeline ─────────────────────────────────
  app.use(requestIdMiddleware);
  app.use(createHttpLogger(logger));
  app.use(helmet());
  app.use(compression());

  const allowAllOrigins = env.CORS_ORIGIN_LIST.includes("*");
  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server, mobile apps (no Origin header), or allowlisted origins
        if (!origin || allowAllOrigins || env.CORS_ORIGIN_LIST.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin '${origin}' is not allowed by CORS policy.`));
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
      exposedHeaders: ["X-Request-Id"],
      credentials: false,
      maxAge: 86400,
    })
  );

  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));

  // ── Rate Limiting ──────────────────────────────────────────────────────────
  const { apiLimiter, authLimiter } = createRateLimiters(env);
  app.use("/api/v1", apiLimiter);

  // ── Root Service Descriptor ────────────────────────────────────────────────
  app.get("/", (_req, res) => {
    res.json({
      success: true,
      service: "bizfolio-expense-backend",
      version: "1.0.0",
      docs: "/api/v1/health/live",
    });
  });

  // ── Wire Auth Middleware & Controllers ─────────────────────────────────────
  const jwtConfig = {
    secret: env.EXPENSE_JWT_SECRET,
    expiresIn: env.EXPENSE_JWT_EXPIRES_IN,
    issuer: env.EXPENSE_JWT_ISSUER,
    audience: env.EXPENSE_JWT_AUDIENCE,
  };

  const authenticate = createAuthenticate({
    authService: services.auth,
    jwtConfig,
  });

  const controllers = {
    health: createHealthController({ getConnections, env }),
    auth: createAuthController({ authService: services.auth }),
    workspace: createWorkspaceController({ workspaceService: services.workspace }),
    category: createCategoryController({
      categoryService: services.category,
      expenseService: services.expense,
    }),
    expense: createExpenseController({ expenseService: services.expense }),
    analytics: createAnalyticsController({ analyticsService: services.analytics }),
  };

  app.use(
    "/api/v1",
    createApiV1Router({ controllers, authenticate, authLimiter })
  );

  // ── Fallbacks & Global Error Normalization ─────────────────────────────────
  app.use(notFoundHandler);
  app.use(createErrorHandler({ isProd: env.IS_PROD, logger }));

  return app;
}
