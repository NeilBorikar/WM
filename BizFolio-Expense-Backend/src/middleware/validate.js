import { ERROR_CODES } from "../config/constants.js";
import { AppError } from "../utils/AppError.js";

/**
 * Zod request validation middleware.
 * Validates `{ body, query, params }` independently and stores sanitized/coerced
 * results onto `req.validated` (and replaces `req.body` safely) so controllers
 * only ever touch clean, typed data.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      req.validated = req.validated || {};

      if (schemas.params) {
        req.validated.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.validated.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.validated.body = schemas.body.parse(req.body);
      }

      next();
    } catch (err) {
      if (err?.name === "ZodError") {
        const details = err.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        }));
        return next(
          AppError.badRequest(
            details.map((d) => `${d.field ? `${d.field}: ` : ""}${d.message}`).join("; "),
            ERROR_CODES.VALIDATION_ERROR,
            details
          )
        );
      }
      return next(err);
    }
  };
}
