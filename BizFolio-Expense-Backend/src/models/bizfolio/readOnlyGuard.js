import { ERROR_CODES } from "../../config/constants.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Attaches Mongoose pre-hooks blocking every write/mutation operation on
 * read-only BizFolio schemas as defense-in-depth alongside Atlas read-only users.
 */
const BLOCKED_DOC_OPS = ["save", "deleteOne"];
const BLOCKED_QUERY_OPS = [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "findOneAndReplace",
  "findOneAndDelete",
  "replaceOne",
  "deleteOne",
  "deleteMany",
];

export function enforceReadOnlySchema(schema, modelName) {
  const reject = () => {
    throw new AppError(
      500,
      `Write operation blocked on read-only BizFolio model '${modelName}'.`,
      ERROR_CODES.READ_ONLY_VIOLATION
    );
  };

  for (const op of BLOCKED_DOC_OPS) {
    schema.pre(op, function blockDocWrite() {
      reject();
    });
  }
  for (const op of BLOCKED_QUERY_OPS) {
    schema.pre(op, function blockQueryWrite() {
      reject();
    });
  }
  schema.pre("insertMany", function blockInsertMany() {
    reject();
  });
}
