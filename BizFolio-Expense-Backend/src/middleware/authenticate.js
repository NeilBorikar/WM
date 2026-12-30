import { ERROR_CODES, ROLES } from "../config/constants.js";
import { AppError } from "../utils/AppError.js";
import { verifyExpenseToken } from "../utils/jwt.js";

/**
 * Authentication middleware backed by:
 *  1. Expense-app JWT verification (isolated secret/issuer/audience).
 *  2. Live read-only lookup of the user (and owner, for managers) in BizFolio
 *     `users` — guaranteeing deactivated/deleted users lose access immediately.
 *  3. Intentionally does NOT check BizFolio's `plan` or `billing`, so Expense
 *     app entitlements stay 100% decoupled from BizFolio subscriptions.
 *  4. Gracefully preserves Expense DB accounting data if a BizFolio owner
 *     completes account deletion.
 */
export function createAuthenticate({ authService, jwtConfig }) {
  return async function authenticate(req, _res, next) {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith("Bearer ")) {
        throw AppError.unauthorized("Access denied. Missing Bearer token.");
      }

      const token = header.slice(7).trim();
      if (!token) {
        throw AppError.unauthorized("Access denied. Empty Bearer token.");
      }

      const claims = verifyExpenseToken(token, jwtConfig);
      const userId = claims.sub;
      if (!userId) {
        throw AppError.unauthorized("Invalid token payload.", ERROR_CODES.UNAUTHORIZED);
      }

      const sessionContext = await authService.resolveActiveSession(userId);
      req.user = sessionContext.user;
      req.ownerId = sessionContext.ownerId;
      req.workspace = sessionContext.workspace;
      req.isOwner = req.user.role === ROLES.OWNER;
      next();
    } catch (err) {
      next(err);
    }
  };
}
