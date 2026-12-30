import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5001),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),

  CORS_ORIGINS: z.string().default("http://localhost:8081,http://localhost:19006,http://localhost:3000"),

  EXPENSE_MONGO_URI: z.string().min(1, "EXPENSE_MONGO_URI is required"),
  BIZFOLIO_MONGO_URI: z.string().min(1, "BIZFOLIO_MONGO_URI is required"),

  EXPENSE_JWT_SECRET: z
    .string()
    .min(32, "EXPENSE_JWT_SECRET must be at least 32 characters long"),
  EXPENSE_JWT_EXPIRES_IN: z.string().default("7d"),
  EXPENSE_JWT_ISSUER: z.string().default("bizfolio-expense-api"),
  EXPENSE_JWT_AUDIENCE: z.string().default("bizfolio-expense-client"),

  BIZFOLIO_API_BASE_URL: z
    .string()
    .url("BIZFOLIO_API_BASE_URL must be a valid URL")
    .default("https://art-finance-management-v2ra.onrender.com/api"),
  BIZFOLIO_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(25000),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).default(300),
  AUTH_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).default(20),

  BUSINESS_TZ_OFFSET_MINUTES: z.coerce.number().int().min(-720).max(840).default(330),
  DEFAULT_CURRENCY: z.string().trim().min(3).max(3).default("INR"),
});

/**
 * Parses and validates environment variables. Fails fast with readable errors
 * so misconfigured deployments never boot into a half-broken state.
 */
export function loadEnv(source = process.env) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  const raw = parsed.data;
  const corsOrigins =
    raw.CORS_ORIGINS.trim() === "*"
      ? ["*"]
      : raw.CORS_ORIGINS.split(",")
          .map((o) => o.trim())
          .filter(Boolean);

  return Object.freeze({
    ...raw,
    IS_PROD: raw.NODE_ENV === "production",
    IS_TEST: raw.NODE_ENV === "test",
    BIZFOLIO_API_BASE_URL: raw.BIZFOLIO_API_BASE_URL.replace(/\/+$/, ""),
    CORS_ORIGIN_LIST: corsOrigins,
  });
}

let cachedEnv = null;

/**
 * Lazily retrieves validated config. Allows test suites to inject/override env
 * before first call without breaking import order.
 */
export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = loadEnv(process.env);
  }
  return cachedEnv;
}

export function resetEnvCache() {
  cachedEnv = null;
}
