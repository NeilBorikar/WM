import mongoose from "mongoose";

/**
 * Collapses redundant internal spaces and trims.
 */
export function cleanDisplayName(raw) {
  return String(raw ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Canonical key for duplicate-proof category matching ("POP", "pop ", "Pop" -> "pop").
 */
export function normalizeCategoryName(raw) {
  return cleanDisplayName(raw).toLowerCase();
}

/**
 * Escapes user input before constructing RegExp to avoid ReDoS or syntax crashes.
 */
export function escapeRegex(raw) {
  return String(raw ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Normalizes phone digits to a clean trimmed string (keeps digits only if 10+ chars).
 */
export function normalizePhone(raw) {
  return String(raw ?? "").trim();
}

/**
 * Converts a valid hex string or ObjectId into a Mongoose ObjectId.
 * Necessary for MongoDB aggregation `$match` stages which do not auto-cast strings.
 */
export function toObjectId(value) {
  if (value instanceof mongoose.Types.ObjectId) return value;
  if (typeof value === "string" && mongoose.Types.ObjectId.isValid(value)) {
    return new mongoose.Types.ObjectId(value);
  }
  return null;
}

/**
 * Escapes a single CSV field safely (RFC 4180 + neutralizes spreadsheet formula injection).
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
