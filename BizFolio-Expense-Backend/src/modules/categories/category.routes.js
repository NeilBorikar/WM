import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { listExpensesSchema } from "../expenses/expense.validator.js";
import {
  categoryIdParamSchema,
  createCategorySchema,
  listCategoriesSchema,
  renameCategorySchema,
} from "./category.validator.js";

export function createCategoryRouter({ controller, authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.get("/", validate(listCategoriesSchema), controller.list);
  router.post("/", validate(createCategorySchema), controller.create);
  router.get("/:categoryId", validate(categoryIdParamSchema), controller.getById);

  // Category drill-down: full date-wise expense history for a single category
  router.get(
    "/:categoryId/expenses",
    validate({
      params: categoryIdParamSchema.params,
      query: listExpensesSchema.query,
    }),
    controller.getCategoryExpenses
  );

  router.patch("/:categoryId", validate(renameCategorySchema), controller.rename);
  router.patch("/:categoryId/archive", validate(categoryIdParamSchema), controller.archive);
  router.patch("/:categoryId/restore", validate(categoryIdParamSchema), controller.restore);

  return router;
}
