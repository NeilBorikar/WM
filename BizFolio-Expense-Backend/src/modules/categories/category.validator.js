import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const categoryIdParamSchema = {
  params: z.object({
    categoryId: z.string().regex(objectIdRegex, "Invalid category ID."),
  }),
};

export const listCategoriesSchema = {
  query: z.object({
    q: z.string().trim().max(60).optional(),
    includeArchived: z
      .enum(["true", "false"])
      .optional()
      .transform((v) => v === "true"),
    includeStats: z
      .enum(["true", "false"])
      .optional()
      .transform((v) => v !== "false"),
    seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
  }),
};

export const createCategorySchema = {
  body: z.object({
    name: z
      .string()
      .trim()
      .min(1, "Category name is required.")
      .max(60, "Category name cannot exceed 60 characters."),
  }),
};

export const renameCategorySchema = {
  params: z.object({
    categoryId: z.string().regex(objectIdRegex, "Invalid category ID."),
  }),
  body: z.object({
    name: z
      .string()
      .trim()
      .min(1, "New category name is required.")
      .max(60, "Category name cannot exceed 60 characters."),
  }),
};
