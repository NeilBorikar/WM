import mongoose from "mongoose";
import { EXPENSE_PLANS } from "../../config/constants.js";

const { Schema } = mongoose;

/**
 * EXPENSE WORKSPACE MODEL
 *
 * One document per BizFolio workshop `ownerId`.
 * Stores ONLY Expense-app settings and this app's OWN future billing/plan state.
 * Never copies BizFolio's profile, password, managers, mandals, bookings, or
 * Razorpay/Google Play identifiers.
 */
const expenseBillingSchema = new Schema(
  {
    provider: {
      type: String,
      enum: ["google_play", "razorpay", "stripe", null],
      default: null,
    },
    productId: { type: String, default: null },
    purchaseToken: { type: String, default: null, select: false },
    orderId: { type: String, default: null },
    paymentId: { type: String, default: null },
    status: { type: String, default: "none" },
    expiresAt: { type: Date, default: null },
    autoRenewing: { type: Boolean, default: false },
    lastVerifiedAt: { type: Date, default: null },
  },
  { _id: false }
);

const workspaceSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      required: true,
      unique: true,
      index: true,
    },
    plan: {
      type: String,
      enum: Object.values(EXPENSE_PLANS),
      default: EXPENSE_PLANS.FREE,
    },
    planExpiresAt: {
      type: Date,
      default: null,
    },
    billing: {
      type: expenseBillingSchema,
      default: () => ({}),
    },
    defaultSeasonYear: {
      type: Number,
      default: () => new Date().getFullYear(),
      min: 2000,
      max: 2100,
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      minlength: 3,
      maxlength: 3,
    },
    seededCategoriesAt: {
      type: Date,
      default: null,
    },
    lastSyncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: "expense_workspaces",
    timestamps: true,
    versionKey: false,
  }
);

export function createWorkspaceModel(conn) {
  return conn.models.ExpenseWorkspace || conn.model("ExpenseWorkspace", workspaceSchema);
}
