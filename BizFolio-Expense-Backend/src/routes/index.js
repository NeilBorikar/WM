import { Router } from "express";
import { createAnalyticsRouter } from "../modules/analytics/analytics.routes.js";
import { createAuthRouter } from "../modules/auth/auth.routes.js";
import { createCategoryRouter } from "../modules/categories/category.routes.js";
import { createExpenseRouter } from "../modules/expenses/expense.routes.js";
import { createHealthRouter } from "../modules/health/health.routes.js";
import { createWorkspaceRouter } from "../modules/workspaces/workspace.routes.js";

export function createApiV1Router({ controllers, authenticate, authLimiter }) {
  const router = Router();

  router.use("/health", createHealthRouter(controllers.health));
  router.use(
    "/auth",
    createAuthRouter({
      controller: controllers.auth,
      authenticate,
      authLimiter,
    })
  );
  router.use(
    "/workspace",
    createWorkspaceRouter({
      controller: controllers.workspace,
      authenticate,
    })
  );
  router.use(
    "/categories",
    createCategoryRouter({
      controller: controllers.category,
      authenticate,
    })
  );
  router.use(
    "/expenses",
    createExpenseRouter({
      controller: controllers.expense,
      authenticate,
    })
  );
  router.use(
    "/analytics",
    createAnalyticsRouter({
      controller: controllers.analytics,
      authenticate,
    })
  );

  return router;
}
