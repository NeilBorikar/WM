import { ERROR_CODES } from "../config/constants.js";

/**
 * Operational error class carrying HTTP status, machine-readable code, and
 * optional structured details safe to return to clients.
 */
export class AppError extends Error {
  constructor(statusCode, message, code = ERROR_CODES.INTERNAL_ERROR, details = null) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }

  static badRequest(message, code = ERROR_CODES.VALIDATION_ERROR, details = null) {
    return new AppError(400, message, code, details);
  }

  static unauthorized(message, code = ERROR_CODES.UNAUTHORIZED) {
    return new AppError(401, message, code);
  }

  static forbidden(message, code = ERROR_CODES.FORBIDDEN) {
    return new AppError(403, message, code);
  }

  static notFound(message, code = ERROR_CODES.NOT_FOUND) {
    return new AppError(404, message, code);
  }

  static conflict(message, code = ERROR_CODES.CONFLICT, details = null) {
    return new AppError(409, message, code, details);
  }

  static badGateway(message, code = ERROR_CODES.UPSTREAM_ERROR) {
    return new AppError(502, message, code);
  }

  static gatewayTimeout(message, code = ERROR_CODES.UPSTREAM_TIMEOUT) {
    return new AppError(504, message, code);
  }
}
