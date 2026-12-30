import mongoose from "mongoose";

const { Schema } = mongoose;

/**
 * Isolated future subscription ledger strictly for the Expense Management app.
 * Completely independent from BizFolio's `subscription_purchases` collection.
 */
const expenseSubscriptionSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
    provider: { type: String, enum: ["google_play", "razorpay", "stripe"], required: true },
    purchaseToken: { type: String, required: true, unique: true, index: true, select: false },
    productId: { type: String, required: true },
    orderId: { type: String, default: null },
    paymentId: { type: String, default: null },
    subscriptionState: { type: String, required: true },
    expiryTime: { type: Date, required: true },
    autoRenewing: { type: Boolean, default: false },
    lastVerifiedAt: { type: Date, default: Date.now },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    collection: "expense_subscriptions",
    timestamps: true,
    versionKey: false,
  }
);

export function createSubscriptionModel(conn) {
  return (
    conn.models.ExpenseSubscription ||
    conn.model("ExpenseSubscription", expenseSubscriptionSchema)
  );
}
