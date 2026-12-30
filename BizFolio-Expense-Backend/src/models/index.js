import { createBizFolioBookingModel } from "./bizfolio/booking.model.js";
import { createBizFolioMandalModel } from "./bizfolio/mandal.model.js";
import { createBizFolioUserModel } from "./bizfolio/user.model.js";
import { createCategoryModel } from "./expense/category.model.js";
import { createExpenseModel } from "./expense/expense.model.js";
import { createSubscriptionModel } from "./expense/subscription.model.js";
import { createWorkspaceModel } from "./expense/workspace.model.js";

/**
 * Binds all models cleanly to their respective Mongoose connections:
 * - BizFolio models -> `bizfolioDb` (strict read-only)
 * - Expense models  -> `expenseDb`  (read-write)
 */
export function buildModels({ expenseDb, bizfolioDb }) {
  return {
    bizfolio: {
      User: createBizFolioUserModel(bizfolioDb),
      Booking: createBizFolioBookingModel(bizfolioDb),
      Mandal: createBizFolioMandalModel(bizfolioDb),
    },
    expense: {
      Workspace: createWorkspaceModel(expenseDb),
      Category: createCategoryModel(expenseDb),
      Expense: createExpenseModel(expenseDb),
      Subscription: createSubscriptionModel(expenseDb),
    },
  };
}
