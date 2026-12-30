import { z } from "zod";

const dateInputSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: "Provide a valid ISO date (e.g. 2026-08-21).",
  });

export const analyticsFilterSchema = {
  query: z.object({
    seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
    from: dateInputSchema.optional(),
    to: dateInputSchema.optional(),
  }),
};

export const seasonOnlySchema = {
  query: z.object({
    seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
  }),
};
