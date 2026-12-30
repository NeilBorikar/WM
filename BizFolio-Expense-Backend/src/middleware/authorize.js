import { ERROR_CODES, EXPENSE_PLANS } from "../config/constants.js";
import { AppError } from "../utils/AppError.js";

/**
 * Role-based access control guard.
 */
export function requireRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(
        AppError.forbidden(
          "You do not have permission to perform this action.",
          ERROR_CODES.FORBIDDEN
        )
      );
    }
    return next();
  };
}

/**
 * Future-ready Expense-app-only subscription guard.
 * Reads strictly from `req.workspace.plan` (`expense_workspaces` collection),
 * never from BizFolio's `users.plan`.
 */
export function requireExpensePlan(requiredPlan = EXPENSE_PLANS.PRO) {
  return (req, _res, next) => {
    const plan = req.workspace?.plan || EXPENSE_PLANS.FREE;
    const expiresAt = req.workspace?.planExpiresAt ? new Date(req.workspace.planExpiresAt) : null;
    const isExpired = expiresAt && new Date() >= expiresAt;
    const effectivePlan = isExpired ? EXPENSE_PLANS.FREE : plan;

    if (requiredPlan === EXPENSE_PLANS.PRO && effectivePlan !== EXPENSE_PLANS.PRO) {
      return next(
        AppError.forbidden(
          "Upgrade your Expense Tracker plan to PRO to access this feature.",
          ERROR_CODES.EXPENSE_PRO_REQUIRED
        )
      );
    }
    return next();
  };
}
