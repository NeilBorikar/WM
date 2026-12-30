import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .min(7, "Enter a valid mobile number / BizFolio ID.")
  .max(20, "Mobile number is too long.");

export const loginBizFolioSchema = {
  body: z.object({
    phone: phoneSchema,
    password: z.string().min(1, "Password is required.").max(128),
  }),
};

export const registerViaBizFolioSchema = {
  body: z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
    workshopName: z
      .string()
      .trim()
      .min(2, "Workshop name must be at least 2 characters.")
      .max(120),
    phone: phoneSchema,
    password: z.string().min(6, "Password must be at least 6 characters.").max(128),
    area: z.string().trim().max(100).optional(),
    city: z.string().trim().max(100).optional(),
  }),
};
