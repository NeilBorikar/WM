import mongoose from "mongoose";

const { Schema } = mongoose;

/**
 * EXPENSE CATEGORY MODEL
 *
 * Scoped strictly per workshop (`ownerId`).
 * `normalizedName` prevents duplicates such as "POP", "pop", and "Pop ".
 * `usageCount` and `lastUsedAt` rank typeahead suggestions by real usage.
 */
const categorySchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Category name is required"],
      trim: true,
      maxlength: 60,
    },
    normalizedName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 60,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    usageCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      default: null,
    },
  },
  {
    collection: "expense_categories",
    timestamps: true,
    versionKey: false,
  }
);

categorySchema.index({ ownerId: 1, normalizedName: 1 }, { unique: true });
categorySchema.index({ ownerId: 1, isArchived: 1, usageCount: -1, name: 1 });

export function createCategoryModel(conn) {
  return conn.models.ExpenseCategory || conn.model("ExpenseCategory", categorySchema);
}
