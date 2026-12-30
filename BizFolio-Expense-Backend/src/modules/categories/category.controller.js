import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/response.js";

export function createCategoryController({ categoryService, expenseService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const result = await categoryService.listCategories(req.ownerId, req.validated.query);
      return sendSuccess(res, result.items, { meta: result.meta });
    }),

    create: asyncHandler(async (req, res) => {
      const { category, created, restored } = await categoryService.createCategory(
        req.ownerId,
        req.user.id,
        req.validated.body.name
      );
      return sendSuccess(res, category, {
        statusCode: created ? 201 : 200,
        message: restored
          ? `Category '${category.name}' restored and ready to use.`
          : `Category '${category.name}' created.`,
      });
    }),

    getById: asyncHandler(async (req, res) => {
      const category = await categoryService.getCategoryById(
        req.ownerId,
        req.validated.params.categoryId
      );
      return sendSuccess(res, category);
    }),

    getCategoryExpenses: asyncHandler(async (req, res) => {
      const data = await expenseService.getExpensesForCategory(
        req.ownerId,
        req.validated.params.categoryId,
        req.validated.query
      );
      return sendSuccess(res, data.payload, { meta: data.meta });
    }),

    rename: asyncHandler(async (req, res) => {
      const category = await categoryService.renameCategory(
        req.ownerId,
        req.validated.params.categoryId,
        req.validated.body.name
      );
      return sendSuccess(res, category, {
        message: "Category renamed successfully.",
      });
    }),

    archive: asyncHandler(async (req, res) => {
      const category = await categoryService.setArchived(
        req.ownerId,
        req.validated.params.categoryId,
        true
      );
      return sendSuccess(res, category, {
        message: "Category archived. Existing expense logs remain intact.",
      });
    }),

    restore: asyncHandler(async (req, res) => {
      const category = await categoryService.setArchived(
        req.ownerId,
        req.validated.params.categoryId,
        false
      );
      return sendSuccess(res, category, {
        message: "Category restored.",
      });
    }),
  };
}
