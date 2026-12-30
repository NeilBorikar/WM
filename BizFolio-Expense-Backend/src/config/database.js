import dns from "node:dns";
import mongoose from "mongoose";

/**
 * Some Windows machines expose only loopback (`127.0.0.1` / `::1`) to Node's
 * c-ares resolver, causing `querySrv ECONNREFUSED` on `mongodb+srv://` URIs.
 * When that happens (or when `DNS_SERVERS` is explicitly configured), switch to
 * reliable public DNS without affecting cloud environments that have real DNS.
 */
function ensureSrvDnsResolver(uris, logger) {
  const needsSrv = uris.some((uri) => typeof uri === "string" && uri.startsWith("mongodb+srv://"));
  if (!needsSrv) return;

  const explicit = process.env.DNS_SERVERS?.split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (explicit && explicit.length > 0) {
    dns.setServers(explicit);
    logger?.info({ dnsServers: explicit }, "Using configured DNS_SERVERS for SRV lookup");
    return;
  }

  const current = dns.getServers();
  const isLoopbackOnly =
    current.length > 0 && current.every((addr) => addr === "127.0.0.1" || addr === "::1");

  if (isLoopbackOnly) {
    const fallback = ["8.8.8.8", "1.1.1.1"];
    dns.setServers(fallback);
    logger?.warn(
      { previousDnsServers: current, dnsServers: fallback },
      "Node DNS pointed only to loopback; falling back to public DNS for MongoDB SRV lookup"
    );
  }
}

/**
 * Dual-Database Connection Manager (Option C Architecture).
 *
 * - `expenseDb`  (READ-WRITE): Dedicated database (`expense-tracker-db`) owning
 *   expense_workspaces, expense_categories, expenses, expense_subscriptions.
 *
 * - `bizfolioDb` (STRICT READ-ONLY): Secondary connection to BizFolio's
 *   `ganesh-mandal-db` (users, bookings, mandals). In production, point
 *   BIZFOLIO_MONGO_URI to a MongoDB Atlas user granted ONLY `read` privileges.
 *   Mongoose pre-hooks in `src/models/bizfolio/` enforce read-only access in code
 *   as a second line of defense.
 */

const BASE_POOL_OPTIONS = Object.freeze({
  maxPoolSize: 20,
  minPoolSize: 2,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
});

function stateLabel(readyState) {
  switch (readyState) {
    case 1:
      return "connected";
    case 2:
      return "connecting";
    case 3:
      return "disconnecting";
    default:
      return "disconnected";
  }
}

function attachConnectionLogs(conn, label, logger) {
  conn.on("connected", () => logger?.info({ db: label }, "MongoDB connected"));
  conn.on("disconnected", () => logger?.warn({ db: label }, "MongoDB disconnected"));
  conn.on("error", (err) => logger?.error({ db: label, err }, "MongoDB connection error"));
}

export async function connectDatabases({ expenseUri, bizfolioUri, logger }) {
  ensureSrvDnsResolver([expenseUri, bizfolioUri], logger);

  const expenseDb = mongoose.createConnection(expenseUri, {
    ...BASE_POOL_OPTIONS,
    autoIndex: process.env.NODE_ENV !== "production",
  });
  attachConnectionLogs(expenseDb, "expenseDb", logger);

  const bizfolioDb = mongoose.createConnection(bizfolioUri, {
    ...BASE_POOL_OPTIONS,
    autoIndex: false, // Never create/modify indexes on BizFolio's database
    autoCreate: false, // Never auto-create collections on BizFolio's database
    readPreference: "secondaryPreferred",
  });
  attachConnectionLogs(bizfolioDb, "bizfolioDb_readOnly", logger);

  await Promise.all([expenseDb.asPromise(), bizfolioDb.asPromise()]);

  // Ensure expenseDb indexes are ready explicitly even in production builds
  await expenseDb.syncIndexes().catch((err) => {
    logger?.warn({ err }, "Index sync warning on expenseDb (will rely on existing indexes)");
  });

  return { expenseDb, bizfolioDb };
}

export function getDatabaseHealth(connections) {
  const expenseState = connections?.expenseDb?.readyState ?? 0;
  const bizfolioState = connections?.bizfolioDb?.readyState ?? 0;
  const ready = expenseState === 1 && bizfolioState === 1;

  return {
    ready,
    expenseDb: stateLabel(expenseState),
    bizfolioDb: stateLabel(bizfolioState),
  };
}

export async function disconnectDatabases(connections, logger) {
  const tasks = [];
  if (connections?.expenseDb) {
    tasks.push(
      connections.expenseDb
        .close(false)
        .catch((err) => logger?.error({ db: "expenseDb", err }, "Error closing expenseDb"))
    );
  }
  if (connections?.bizfolioDb) {
    tasks.push(
      connections.bizfolioDb
        .close(false)
        .catch((err) => logger?.error({ db: "bizfolioDb", err }, "Error closing bizfolioDb"))
    );
  }
  await Promise.all(tasks);
}
