import { asyncHandler } from "../../utils/asyncHandler.js";
import { buildPaginationMeta, sendSuccess } from "../../utils/response.js";

export function createExpenseController({ expenseService }) {
  return {
    create: asyncHandler(async (req, res) => {
      const expense = await expenseService.createExpense({
        ownerId: req.ownerId,
        actor: req.user,
        payload: req.validated.body,
      });
      return sendSuccess(res, expense, {
        statusCode: 201,
        message: "Expense recorded successfully.",
      });
    }),

    list: asyncHandler(async (req, res) => {
      const result = await expenseService.listExpenses(req.ownerId, req.validated.query);
      const data = {
        items: result.items,
        summary: result.summary,
        ...(result.groupedByDate ? { dateLogs: result.groupedByDate } : {}),
      };
      return sendSuccess(res, data, {
        meta: buildPaginationMeta(result.pagination),
      });
    }),

    exportCsv: asyncHandler(async (req, res) => {
      const csv = await expenseService.exportExpensesCsv(req.ownerId, req.validated.query);
      const suffix = req.validated.query.seasonYear || "all";
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="expenses-${suffix}.csv"`
      );
      return res.status(200).send(csv);
    }),

    getById: asyncHandler(async (req, res) => {
      const expense = await expenseService.getExpenseById(
        req.ownerId,
        req.validated.params.expenseId
      );
      return sendSuccess(res, expense);
    }),

    update: asyncHandler(async (req, res) => {
      const expense = await expenseService.updateExpense({
        ownerId: req.ownerId,
        actor: req.user,
        expenseId: req.validated.params.expenseId,
        updates: req.validated.body,
      });
      return sendSuccess(res, expense, {
        message: "Expense updated successfully.",
      });
    }),

    remove: asyncHandler(async (req, res) => {
      const expense = await expenseService.softDeleteExpense({
        ownerId: req.ownerId,
        actor: req.user,
        expenseId: req.validated.params.expenseId,
      });
      return sendSuccess(res, expense, {
        message: "Expense deleted successfully (can be restored by owner).",
      });
    }),

    restore: asyncHandler(async (req, res) => {
      const expense = await expenseService.restoreExpense({
        ownerId: req.ownerId,
        actor: req.user,
        expenseId: req.validated.params.expenseId,
      });
      return sendSuccess(res, expense, {
        message: "Expense restored successfully.",
      });
    }),
  };
}
