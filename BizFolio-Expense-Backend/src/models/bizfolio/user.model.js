import mongoose from "mongoose";
import { enforceReadOnlySchema } from "./readOnlyGuard.js";

const { Schema } = mongoose;

/**
 * Explicit allowlist projection for BizFolio user profiles.
 * Intentionally excludes password, plan, planExpiresAt, billing, purchaseToken,
 * and internal payment gateway identifiers.
 */
export const BIZFOLIO_USER_PUBLIC_PROJECTION = Object.freeze({
  _id: 1,
  name: 1,
  workshopName: 1,
  phone: 1,
  role: 1,
  location: 1,
  ownerId: 1,
  isActive: 1,
  deletionRequestedAt: 1,
  deletionScheduledFor: 1,
  createdAt: 1,
});

/**
 * Minimal projection used solely during login password verification.
 */
export const BIZFOLIO_USER_AUTH_PROJECTION = Object.freeze({
  ...BIZFOLIO_USER_PUBLIC_PROJECTION,
  password: 1,
});

const locationSchema = new Schema(
  {
    area: { type: String, trim: true },
    city: { type: String, trim: true },
  },
  { _id: false }
);

const bizfolioUserSchema = new Schema(
  {
    name: { type: String, trim: true },
    workshopName: { type: String, trim: true },
    phone: { type: String, trim: true },
    password: { type: String, select: false },
    role: { type: String, enum: ["owner", "manager", "admin"] },
    location: { type: locationSchema, default: {} },
    ownerId: { type: Schema.Types.ObjectId, default: null },
    isActive: { type: Boolean, default: true },
    deletionRequestedAt: { type: Date, default: null },
    deletionScheduledFor: { type: Date, default: null },
    createdAt: { type: Date },
  },
  {
    collection: "users",
    versionKey: false,
    strict: true, // Drops undeclared BizFolio billing/plan fields even if fetched accidentally
    autoCreate: false,
    autoIndex: false,
  }
);

enforceReadOnlySchema(bizfolioUserSchema, "BizFolioUser");

export function createBizFolioUserModel(conn) {
  return conn.models.BizFolioUser || conn.model("BizFolioUser", bizfolioUserSchema);
}
