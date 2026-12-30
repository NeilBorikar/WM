/**
 * Shared domain constants for the BizFolio Expense Management Backend.
 * Keeping enums & defaults centralized guarantees parity across validators,
 * Mongoose schemas, services, and API responses.
 */

export const ROLES = Object.freeze({
  OWNER: "owner",
  MANAGER: "manager",
  ADMIN: "admin",
});

export const EXPENSE_PLANS = Object.freeze({
  FREE: "FREE",
  PRO: "PRO",
});

export const PAYMENT_MODES = Object.freeze([
  "cash",
  "upi",
  "bank",
  "credit",
  "cheque",
  "other",
]);

/**
 * Default expense categories auto-seeded idempotently once per workshop
 * when the owner (or a manager of that owner) first signs in or registers.
 */
export const DEFAULT_EXPENSE_CATEGORIES = Object.freeze([
  "POP",
  "Colour",
  "Fibre",
  "Prabal Material",
  "Food",
  "Labour",
]);

export const PAGINATION = Object.freeze({
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 25,
  MAX_LIMIT: 100,
});

export const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  TOKEN_EXPIRED: "TOKEN_EXPIRED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  USER_NOT_REGISTERED_ON_BIZFOLIO: "USER_NOT_REGISTERED_ON_BIZFOLIO",
  ACCOUNT_INACTIVE: "ACCOUNT_INACTIVE",
  ACCOUNT_DELETED: "ACCOUNT_DELETED",
  OWNER_NOT_FOUND: "OWNER_NOT_FOUND",
  OWNER_INACTIVE: "OWNER_INACTIVE",
  OWNER_DELETED: "OWNER_DELETED",
  EXPENSE_PRO_REQUIRED: "EXPENSE_PRO_REQUIRED",
  RATE_LIMITED: "RATE_LIMITED",
  UPSTREAM_TIMEOUT: "UPSTREAM_TIMEOUT",
  UPSTREAM_ERROR: "UPSTREAM_ERROR",
  READ_ONLY_VIOLATION: "READ_ONLY_VIOLATION",
  INTERNAL_ERROR: "INTERNAL_ERROR",
});
