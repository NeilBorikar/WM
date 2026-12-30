import { ERROR_CODES } from "../config/constants.js";
import { AppError } from "../utils/AppError.js";

export function notFoundHandler(req, _res, next) {
  next(
    AppError.notFound(
      `Route ${req.method} ${req.originalUrl} not found.`,
      ERROR_CODES.NOT_FOUND
    )
  );
}
