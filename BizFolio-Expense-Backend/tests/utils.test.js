import assert from "node:assert/strict";
import test from "node:test";
import { ERROR_CODES } from "../src/config/constants.js";
import { loadEnv } from "../src/config/env.js";
import {
  buildDateRangeFilter,
  formatMongoTimezoneOffset,
  getBusinessYear,
  parseBoundaryDate,
  toBusinessDateKey,
} from "../src/utils/dateRange.js";
import { signExpenseToken, verifyExpenseToken } from "../src/utils/jwt.js";
import { paiseToRupees, roundRupees, rupeesToPaise } from "../src/utils/money.js";
import {
  cleanDisplayName,
  escapeCsvCell,
  escapeRegex,
  normalizeCategoryName,
  toObjectId,
} from "../src/utils/normalize.js";

test("money utilities avoid IEEE-754 floating-point drift", () => {
  const sumPaise = rupeesToPaise(10.1) + rupeesToPaise(20.2);
  assert.equal(sumPaise, 3030);
  assert.equal(paiseToRupees(sumPaise), 30.3);
  assert.equal(roundRupees(19.999), 20);
  assert.throws(() => rupeesToPaise("not-a-number"));
});

test("dateRange utilities align days to IST (+05:30)", () => {
  // 2026-08-21T20:00:00Z is 2026-08-22 01:30 AM IST
  const lateUtc = new Date("2026-08-21T20:00:00.000Z");
  assert.equal(toBusinessDateKey(lateUtc, 330), "2026-08-22");
  assert.equal(getBusinessYear(lateUtc, 330), 2026);

  const start = parseBoundaryDate("2026-08-22", "start", 330);
  const end = parseBoundaryDate("2026-08-22", "end", 330);
  assert.equal(start.toISOString(), "2026-08-21T18:30:00.000Z");
  assert.equal(end.toISOString(), "2026-08-22T18:29:59.999Z");

  const range = buildDateRangeFilter("2026-08-22", "2026-08-22", 330);
  assert.equal(range.$gte.toISOString(), start.toISOString());
  assert.equal(range.$lte.toISOString(), end.toISOString());
  assert.equal(formatMongoTimezoneOffset(330), "+05:30");
  assert.equal(formatMongoTimezoneOffset(-300), "-05:00");
});

test("normalize utilities clean names, prevent duplicate keys, and neutralize CSV formulas", () => {
  assert.equal(cleanDisplayName("  Prabal   Material "), "Prabal Material");
  assert.equal(normalizeCategoryName("  POP  "), "pop");
  assert.equal(normalizeCategoryName("Prabal   Material"), "prabal material");
  assert.equal(escapeRegex("a+b(c)?"), "a\\+b\\(c\\)\\?");
  assert.equal(escapeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('POP, "25kg"'), '"POP, ""25kg"""');
  assert.equal(toObjectId("invalid-id"), null);
  assert.equal(String(toObjectId("65f1a2b3c4d5e6f7a8b9c0d1")), "65f1a2b3c4d5e6f7a8b9c0d1");
});

test("jwt utilities enforce secret, issuer, and audience isolation", () => {
  const cfg = {
    secret: "a-very-long-expense-secret-at-least-32-chars",
    expiresIn: "1h",
    issuer: "bizfolio-expense-api",
    audience: "bizfolio-expense-client",
  };
  const token = signExpenseToken(
    { userId: "65f1a2b3c4d5e6f7a8b9c0d1", ownerId: "65f1a2b3c4d5e6f7a8b9c0d1", role: "owner" },
    cfg
  );
  const claims = verifyExpenseToken(token, cfg);
  assert.equal(claims.sub, "65f1a2b3c4d5e6f7a8b9c0d1");
  assert.equal(claims.ownerId, "65f1a2b3c4d5e6f7a8b9c0d1");
  assert.equal(claims.role, "owner");

  // Token signed for another secret must be rejected
  assert.throws(
    () => verifyExpenseToken(token, { ...cfg, secret: "b-completely-different-secret-32-characters" }),
    (err) => err.statusCode === 401 && err.code === ERROR_CODES.UNAUTHORIZED
  );

  // Token signed for wrong issuer must be rejected
  assert.throws(
    () => verifyExpenseToken(token, { ...cfg, issuer: "bizfolio-main-api" }),
    (err) => err.statusCode === 401
  );
});

test("env loader fails fast on missing/short secrets", () => {
  assert.throws(
    () =>
      loadEnv({
        EXPENSE_MONGO_URI: "mongodb://localhost/a",
        BIZFOLIO_MONGO_URI: "mongodb://localhost/b",
        EXPENSE_JWT_SECRET: "too-short",
      }),
    /EXPENSE_JWT_SECRET/
  );

  const valid = loadEnv({
    NODE_ENV: "production",
    PORT: "5055",
    EXPENSE_MONGO_URI: "mongodb://localhost/expense-db",
    BIZFOLIO_MONGO_URI: "mongodb://localhost/bizfolio-db",
    EXPENSE_JWT_SECRET: "x".repeat(40),
    BIZFOLIO_API_BASE_URL: "https://example.com/api///",
    CORS_ORIGINS: "https://app1.example.com, https://app2.example.com",
  });
  assert.equal(valid.IS_PROD, true);
  assert.equal(valid.PORT, 5055);
  assert.equal(valid.BIZFOLIO_API_BASE_URL, "https://example.com/api");
  assert.deepEqual(valid.CORS_ORIGIN_LIST, [
    "https://app1.example.com",
    "https://app2.example.com",
  ]);
});
