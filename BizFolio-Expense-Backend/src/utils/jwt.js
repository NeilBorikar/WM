import jwt from "jsonwebtoken";
import { ERROR_CODES } from "../config/constants.js";
import { AppError } from "./AppError.js";

/**
 * Signs an Expense-app-only JWT.
 * Uses a dedicated secret, issuer, and audience so BizFolio tokens cannot be
 * accepted here and Expense tokens cannot be replayed against BizFolio.
 */
export function signExpenseToken({ userId, ownerId, role }, jwtConfig) {
  return jwt.sign(
    {
      sub: String(userId),
      ownerId: String(ownerId),
      role,
    },
    jwtConfig.secret,
    {
      expiresIn: jwtConfig.expiresIn,
      issuer: jwtConfig.issuer,
      audience: jwtConfig.audience,
      algorithm: "HS256",
    }
  );
}

/**
 * Verifies an Expense-app JWT and returns decoded claims or throws typed AppError.
 */
export function verifyExpenseToken(token, jwtConfig) {
  try {
    return jwt.verify(token, jwtConfig.secret, {
      issuer: jwtConfig.issuer,
      audience: jwtConfig.audience,
      algorithms: ["HS256"],
    });
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      throw AppError.unauthorized(
        "Your session has expired. Please login again.",
        ERROR_CODES.TOKEN_EXPIRED
      );
    }
    throw AppError.unauthorized("Invalid authentication token.", ERROR_CODES.UNAUTHORIZED);
  }
}
