import { z } from "zod";

export const updateWorkspaceSettingsSchema = {
  body: z
    .object({
      defaultSeasonYear: z.number().int().min(2000).max(2100).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one updatable setting must be provided.",
    }),
};
