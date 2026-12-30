import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { analyticsFilterSchema, seasonOnlySchema } from "./analytics.validator.js";

export function createAnalyticsRouter({ controller, authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.get("/pnl", validate(analyticsFilterSchema), controller.pnlSummary);
  router.get("/categories", validate(analyticsFilterSchema), controller.categoryBreakdown);
  router.get("/daily-trend", validate(analyticsFilterSchema), controller.dailyTrend);
  router.get("/yearly", controller.yearlyComparison);
  router.get("/revenue/mandals", validate(seasonOnlySchema), controller.mandalRevenue);

  return router;
}
