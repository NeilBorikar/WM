import { createRequire } from "node:module";
import pino from "pino";

const require = createRequire(import.meta.url);

function isPinoPrettyAvailable() {
  try {
    require.resolve("pino-pretty");
    return true;
  } catch {
    return false;
  }
}

/**
 * Creates a structured JSON logger with automatic redaction of credentials,
 * bearer tokens, and payment/billing identifiers.
 */
export function createLogger({ level = "info", pretty = false } = {}) {
  const options = {
    level,
    base: { service: "bizfolio-expense-backend" },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "body.password",
        "*.password",
        "*.token",
        "*.purchaseToken",
        "*.EXPENSE_JWT_SECRET",
      ],
      censor: "[REDACTED]",
    },
  };

  if (pretty && isPinoPrettyAvailable()) {
    options.transport = {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "SYS:standard",
        ignore: "pid,hostname",
      },
    };
  }

  return pino(options);
}
