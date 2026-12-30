import mongoose from "mongoose";
import { PAYMENT_MODES } from "../../config/constants.js";

const { Schema } = mongoose;

/**
 * EXPENSE MODEL
 *
 * Stores every daily purchase/outflow for a workshop (`ownerId`).
 * Monetary value is persisted as integer `amountPaise` alongside `amount`
 * (₹) so sums & P&L aggregations never suffer IEEE-754 floating-point drift.
 * Uses soft deletion (`isDeleted`, `deletedAt`, `deletedBy`) for audit safety.
 */
const expenseSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "ExpenseCategory",
      required: [true, "Category is required"],
    },
    categoryNameSnapshot: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    itemName: {
      type: String,
      required: [true, "Item name or description is required"],
      trim: true,
      maxlength: 140,
    },
    quantity: {
      type: Number,
      default: null,
      min: [0.001, "Quantity must be greater than 0"],
    },
    unit: {
      type: String,
      default: null,
      trim: true,
      maxlength: 30,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: [1, "Amount must be at least 1 paisa"],
      validate: {
        validator: Number.isInteger,
        message: "amountPaise must be an integer",
      },
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, "Amount must be greater than 0"],
    },
    expenseDate: {
      type: Date,
      required: true,
    },
    seasonYear: {
      type: Number,
      required: true,
      min: 2000,
      max: 2100,
    },
    paymentMode: {
      type: String,
      enum: PAYMENT_MODES,
      default: "cash",
    },
    vendorName: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },
    notes: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },
    receiptUrl: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },
    addedBy: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    addedByNameSnapshot: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    addedByRole: {
      type: String,
      enum: ["owner", "manager", "admin"],
      default: "owner",
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: Schema.Types.ObjectId,
      default: null,
    },
  },
  {
    collection: "expenses",
    timestamps: true,
    versionKey: false,
  }
);

// Compound indexes engineered for every real query pattern
expenseSchema.index({ ownerId: 1, isDeleted: 1, expenseDate: -1, createdAt: -1 });
expenseSchema.index({ ownerId: 1, categoryId: 1, isDeleted: 1, expenseDate: -1 });
expenseSchema.index({ ownerId: 1, seasonYear: 1, isDeleted: 1, expenseDate: -1 });
expenseSchema.index({ ownerId: 1, seasonYear: 1, isDeleted: 1, categoryId: 1 });

export function createExpenseModel(conn) {
  return conn.models.Expense || conn.model("Expense", expenseSchema);
}
