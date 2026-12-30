import mongoose from "mongoose";
import { enforceReadOnlySchema } from "./readOnlyGuard.js";

const { Schema } = mongoose;

const embeddedPaymentSchema = new Schema(
  {
    amount: { type: Number },
    paymentMode: { type: String },
    paymentDate: { type: Date },
    addedBy: { type: Schema.Types.ObjectId },
    isAdvance: { type: Boolean },
    createdAt: { type: Date },
  },
  { _id: true, versionKey: false }
);

/**
 * STRICT READ-ONLY view of BizFolio `bookings` collection.
 * All mandal payment inflows live in `bookings.payments[]` and `totalPaid`,
 * scoped by `vendorId` (always the workshop owner's `_id`).
 */
const bizfolioBookingSchema = new Schema(
  {
    mandalId: { type: Schema.Types.ObjectId },
    vendorId: { type: Schema.Types.ObjectId },
    year: { type: Number },
    murtiSize: { type: String },
    originalPrice: { type: Number },
    finalPrice: { type: Number },
    advancePaid: { type: Number },
    totalPaid: { type: Number },
    remainingAmount: { type: Number },
    status: { type: String },
    grade: { type: String },
    payments: { type: [embeddedPaymentSchema], default: [] },
    createdAt: { type: Date },
  },
  {
    collection: "bookings",
    versionKey: false,
    strict: true,
    autoCreate: false,
    autoIndex: false,
  }
);

enforceReadOnlySchema(bizfolioBookingSchema, "BizFolioBooking");

export function createBizFolioBookingModel(conn) {
  return conn.models.BizFolioBooking || conn.model("BizFolioBooking", bizfolioBookingSchema);
}
