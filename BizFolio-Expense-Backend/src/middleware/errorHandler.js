import { ERROR_CODES } from "../config/constants.js";
import { AppError } from "../utils/AppError.js";

/**
 * Global error handler that converts operational, Mongoose, MongoDB duplicate-key,
 * JSON syntax, and unexpected errors into a consistent JSON envelope without
 * leaking stack traces or internal database details in production.
 */
export function createErrorHandler({ isProd = false, logger }) {
  return (err, req, res, _next) => {
    let statusCode = 500;
    let code = ERROR_CODES.INTERNAL_ERROR;
    let message = "Internal server error.";
    let details = null;

    if (err instanceof AppError) {
      statusCode = err.statusCode;
      code = err.code;
      message = err.message;
      details = err.details;
    } else if (err?.type === "entity.parse.failed") {
      statusCode = 400;
      code = ERROR_CODES.VALIDATION_ERROR;
      message = "Malformed JSON request body.";
    } else if (err?.code === 11000) {
      statusCode = 409;
      code = ERROR_CODES.CONFLICT;
      const fields = Object.keys(err.keyPattern || err.keyValue || {});
      message = fields.length
        ? `Duplicate value for unique field(s): ${fields.join(", ")}.`
        : "A record with the same unique value already exists.";
    } else if (err?.name === "CastError") {
      statusCode = 400;
      code = ERROR_CODES.VALIDATION_ERROR;
      message = `Invalid identifier provided for '${err.path}'.`;
    } else if (err?.name === "ValidationError" && err.errors) {
      statusCode = 400;
      code = ERROR_CODES.VALIDATION_ERROR;
      details = Object.values(err.errors).map((e) => ({
        field: e.path,
        message: e.message,
      }));
      message = details.map((d) => d.message).join("; ");
    } else if (!isProd && err?.message) {
      message = err.message;
    }

    if (statusCode >= 500) {
      logger?.error({ reqId: req.id, err }, "Unhandled server error");
    }

    const body = {
      success: false,
      code,
      message,
      requestId: req.id,
    };
    if (details) body.details = details;
    if (!isProd && statusCode >= 500 && err?.stack) body.stack = err.stack;

    return res.status(statusCode).json(body);
  };
}
