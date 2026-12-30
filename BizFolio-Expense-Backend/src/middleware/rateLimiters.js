import rateLimit from "express-rate-limit";
import { ERROR_CODES } from "../config/constants.js";

function rateLimitHandler(_req, res) {
  return res.status(429).json({
    success: false,
    code: ERROR_CODES.RATE_LIMITED,
    message: "Too many requests. Please slow down and try again shortly.",
  });
}

export function createRateLimiters(env) {
  const apiLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: rateLimitHandler,
    skip: (req) => req.path.startsWith("/health/"),
  });

  const authLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.AUTH_RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: rateLimitHandler,
  });

  return { apiLimiter, authLimiter };
}
