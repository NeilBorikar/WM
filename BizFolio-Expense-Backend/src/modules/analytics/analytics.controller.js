import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/response.js";

export function createAnalyticsController({ analyticsService }) {
  return {
    pnlSummary: asyncHandler(async (req, res) => {
      const data = await analyticsService.getProfitLossSummary(
        req.ownerId,
        req.validated.query
      );
      return sendSuccess(res, data);
    }),

    categoryBreakdown: asyncHandler(async (req, res) => {
      const data = await analyticsService.getCategoryBreakdown(
        req.ownerId,
        req.validated.query
      );
      return sendSuccess(res, data);
    }),

    dailyTrend: asyncHandler(async (req, res) => {
      const data = await analyticsService.getDailyTrend(req.ownerId, req.validated.query);
      return sendSuccess(res, data);
    }),

    yearlyComparison: asyncHandler(async (req, res) => {
      const data = await analyticsService.getYearlyComparison(req.ownerId);
      return sendSuccess(res, data);
    }),

    mandalRevenue: asyncHandler(async (req, res) => {
      const items = await analyticsService.getRevenueByMandal(
        req.ownerId,
        req.validated.query
      );
      return sendSuccess(res, items, { meta: { count: items.length } });
    }),
  };
}
