import { Router } from "express";
import { ROLES } from "../../config/constants.js";
import { requireRoles } from "../../middleware/authorize.js";
import { validate } from "../../middleware/validate.js";
import {
  createExpenseSchema,
  expenseIdParamSchema,
  exportExpensesSchema,
  listExpensesSchema,
  updateExpenseSchema,
} from "./expense.validator.js";

export function createExpenseRouter({ controller, authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.get("/", validate(listExpensesSchema), controller.list);
  router.post("/", validate(createExpenseSchema), controller.create);

  // Declared before /:expenseId to prevent route shadowing
  router.get("/export/csv", validate(exportExpensesSchema), controller.exportCsv);

  router.get("/:expenseId", validate(expenseIdParamSchema), controller.getById);
  router.patch("/:expenseId", validate(updateExpenseSchema), controller.update);
  router.delete("/:expenseId", validate(expenseIdParamSchema), controller.remove);
  router.patch(
    "/:expenseId/restore",
    requireRoles(ROLES.OWNER),
    validate(expenseIdParamSchema),
    controller.restore
  );

  return router;
}
