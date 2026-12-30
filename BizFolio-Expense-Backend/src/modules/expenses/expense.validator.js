import { z } from "zod";
import { PAGINATION, PAYMENT_MODES } from "../../config/constants.js";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const dateInputSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: "Provide a valid ISO date (e.g. 2026-08-21).",
  });

const positiveAmountSchema = z.coerce
  .number()
  .finite("Amount must be a finite number.")
  .positive("Amount must be greater than 0.")
  .max(100_000_000, "Amount exceeds maximum allowed limit.")
  .refine((v) => Math.round(v * 100) >= 1, {
    message: "Amount must be at least ₹0.01.",
  });

export const expenseIdParamSchema = {
  params: z.object({
    expenseId: z.string().regex(objectIdRegex, "Invalid expense ID."),
  }),
};

export const createExpenseSchema = {
  body: z
    .object({
      categoryId: z.string().regex(objectIdRegex, "Invalid category ID.").optional(),
      categoryName: z.string().trim().min(1).max(60).optional(),
      itemName: z.string().trim().min(1, "Item name is required.").max(140),
      amount: positiveAmountSchema,
      quantity: z.coerce.number().positive().max(1_000_000).nullable().optional(),
      unit: z.string().trim().max(30).nullable().optional(),
      expenseDate: dateInputSchema.optional(),
      seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
      paymentMode: z.enum(PAYMENT_MODES).default("cash"),
      vendorName: z.string().trim().max(100).nullable().optional(),
      notes: z.string().trim().max(500).nullable().optional(),
      receiptUrl: z.string().trim().url().max(500).nullable().optional(),
    })
    .refine((data) => Boolean(data.categoryId || data.categoryName), {
      message: "Either categoryId or categoryName is required.",
      path: ["categoryId"],
    }),
};

export const updateExpenseSchema = {
  params: expenseIdParamSchema.params,
  body: z
    .object({
      categoryId: z.string().regex(objectIdRegex, "Invalid category ID.").optional(),
      categoryName: z.string().trim().min(1).max(60).optional(),
      itemName: z.string().trim().min(1).max(140).optional(),
      amount: positiveAmountSchema.optional(),
      quantity: z.coerce.number().positive().max(1_000_000).nullable().optional(),
      unit: z.string().trim().max(30).nullable().optional(),
      expenseDate: dateInputSchema.optional(),
      seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
      paymentMode: z.enum(PAYMENT_MODES).optional(),
      vendorName: z.string().trim().max(100).nullable().optional(),
      notes: z.string().trim().max(500).nullable().optional(),
      receiptUrl: z.string().trim().url().max(500).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "Provide at least one field to update.",
    }),
};

export const listExpensesSchema = {
  query: z.object({
    categoryId: z.string().regex(objectIdRegex, "Invalid category ID.").optional(),
    seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
    from: dateInputSchema.optional(),
    to: dateInputSchema.optional(),
    paymentMode: z.enum(PAYMENT_MODES).optional(),
    addedBy: z.string().regex(objectIdRegex, "Invalid user ID.").optional(),
    q: z.string().trim().max(100).optional(),
    groupBy: z.enum(["none", "date"]).default("none"),
    page: z.coerce.number().int().min(1).default(PAGINATION.DEFAULT_PAGE),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(PAGINATION.MAX_LIMIT)
      .default(PAGINATION.DEFAULT_LIMIT),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
    includeDeleted: z
      .enum(["true", "false"])
      .optional()
      .transform((v) => v === "true"),
  }),
};

export const exportExpensesSchema = {
  query: z.object({
    categoryId: z.string().regex(objectIdRegex, "Invalid category ID.").optional(),
    seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
    from: dateInputSchema.optional(),
    to: dateInputSchema.optional(),
    paymentMode: z.enum(PAYMENT_MODES).optional(),
  }),
};
