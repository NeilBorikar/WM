# BizFolio Expense Management Backend

Production-grade **Node.js (ESM) + Express + Dual-MongoDB** backend for tracking daily workshop/mandal expenses, date-wise and category-wise spend logs, and live **Net Profit / Loss** integrated seamlessly with **BizFolio (`Art-Finance-Management`)**.

---

## Architecture (Option C — Omnichannel, Zero Clashes)

- **Read-Write Database (`expense-tracker-db`)**: Owns `expense_workspaces`, `expense_categories`, `expenses`, and `expense_subscriptions`.
- **Strict Read-Only Database (`ganesh-mandal-db`)**: Secondary Mongoose connection reading live identity (`users`), bookings/payments (`bookings`), and mandal names (`mandals`) from BizFolio.
  - Enforced **in code** by Mongoose write-blocking pre-hooks (`src/models/bizfolio/readOnlyGuard.js`).
  - Enforce **in MongoDB Atlas** with a dedicated read-only user granted ONLY `read` privileges on `ganesh-mandal-db`.
- **Zero Billing / Plan Leakage**: BizFolio's `plan`, `planExpiresAt`, `billing`, `purchaseToken`, and `subscription_purchases` are never read, copied, or returned. Managers can use this app even if the owner's BizFolio PRO plan expires.
- **Single-Source-of-Truth Registration**: New users registering here are proxied to BizFolio's `POST /api/auth/register` — zero dual-writes and zero out-of-sync user records.
- **Isolated Auth**: Separate `EXPENSE_JWT_SECRET`, issuer, and audience so tokens cannot be replayed across apps.
- **Exact Money Math**: All amounts persisted as integer `amountPaise` (`₹10.10 + ₹20.20 = ₹30.30`, zero float drift).
- **IST-Safe Daily Grouping**: Configurable `BUSINESS_TZ_OFFSET_MINUTES=330` (+05:30).

---

## Folder Structure

```
src/
├── server.js                        # Composition root, dual DB connect, graceful shutdown
├── app.js                           # Pure testable Express factory (helmet, cors, rate limits, routes)
├── config/
│   ├── env.js                       # Zod-validated fail-fast environment config
│   ├── constants.js                 # Roles, payment modes, default categories, error codes
│   ├── logger.js                    # Pino structured logger with credential redaction
│   └── database.js                  # Dual Mongoose connections + health + graceful disconnect
├── utils/
│   ├── AppError.js                  # Typed operational HTTP errors
│   ├── asyncHandler.js              # Async Express error forwarding
│   ├── response.js                  # Uniform { success, data, meta } envelope
│   ├── money.js                     # Integer-paise conversion helpers
│   ├── dateRange.js                 # Timezone-aware YYYY-MM-DD boundary & season helpers
│   ├── normalize.js                 # Category normalization, regex escaping, ObjectId, CSV safety
│   └── jwt.js                       # Isolated Expense JWT sign/verify
├── middleware/
│   ├── requestId.js                 # X-Request-Id correlation ID
│   ├── httpLogger.js                # Structured HTTP access logs
│   ├── rateLimiters.js              # Global + strict auth rate limits
│   ├── validate.js                  # Zod validator for params/query/body
│   ├── authenticate.js              # Expense JWT + live BizFolio account status check
│   ├── authorize.js                 # RBAC + future Expense-only plan guard
│   ├── notFound.js                  # Uniform 404 handler
│   └── errorHandler.js              # Centralized error normalizer
├── models/
│   ├── bizfolio/                    # STRICT READ-ONLY schemas (ganesh-mandal-db)
│   └── expense/                     # READ-WRITE schemas (expense-tracker-db)
├── integrations/
│   └── bizfolio.client.js           # Resilient HTTP client for POST /api/auth/register
├── modules/
│   ├── health/                      # /api/v1/health/live & /ready
│   ├── auth/                        # Login with BizFolio, Register, Me, Live Team
│   ├── workspaces/                  # Tenant settings, Expense-only plan/billing, atomic seeding
│   ├── categories/                  # Ranked typeahead, inline-safe create, rename, archive, drill-down
│   ├── expenses/                    # Daily ledger CRUD, inline category creation, soft delete, CSV export
│   └── analytics/                   # Live BizFolio revenue + Net Cash/Projected P&L + trends + YoY
└── routes/index.js                  # Mounts /api/v1/*
```

---

## MongoDB Atlas Setup (Recommended for Production)

1. On your existing MongoDB Atlas cluster, create a database user **`expense_app_rw`**:
   - Grant **`readWrite`** on database **`expense-tracker-db`** -> use as `EXPENSE_MONGO_URI`.
2. Create a second database user **`expense_bizfolio_ro`**:
   - Grant **`read`** ONLY on database **`ganesh-mandal-db`** -> use as `BIZFOLIO_MONGO_URI`.

*(Even if both URIs point to the same cluster during local dev, keep the two database names distinct.)*

---

## API Reference (`/api/v1`)

### Health
- `GET /api/v1/health/live` — Process liveness probe.
- `GET /api/v1/health/ready` — Dual MongoDB readiness probe (`expenseDb` + `bizfolioDb`).

### Auth & Team
- `POST /api/v1/auth/login-bizfolio` — `{ phone, password }` → verifies live against BizFolio `users` (ignores BizFolio PRO plan), seeds 6 default categories (`POP`, `Colour`, `Fibre`, `Prabal Material`, `Food`, `Labour`) on first login, returns isolated Expense JWT + sanitized profile + workspace.
  - Returns `404 USER_NOT_REGISTERED_ON_BIZFOLIO` if phone is not registered on BizFolio.
- `POST /api/v1/auth/register` — `{ name, workshopName, phone, password, area?, city? }` → proxies to BizFolio `POST /api/auth/register`, initializes Expense workspace & default categories, returns Expense JWT.
- `GET /api/v1/auth/me` — Live profile + Expense workspace.
- `GET /api/v1/auth/team` — Live owner + managers from BizFolio (billing fields stripped).

### Workspace
- `GET /api/v1/workspace` — Expense workspace metadata (`plan`, `defaultSeasonYear`, `currency`).
- `PATCH /api/v1/workspace/settings` *(owner only)* — Update `{ defaultSeasonYear }`.

### Categories (Typeahead + Inline Auto-Create)
- `GET /api/v1/categories?q=&includeArchived=false&includeStats=true&seasonYear=`
  - Ranked prefix matches + most-used first.
  - Response `meta.exactMatchExists` & `meta.canCreateInline` tell the UI when to show **`+ Add "<query>"`**.
- `POST /api/v1/categories` — `{ name }` (restores archived match; rejects active duplicates with `409`).
- `GET /api/v1/categories/:categoryId` — Category details.
- `GET /api/v1/categories/:categoryId/expenses?from=&to=&seasonYear=&page=&limit=` — **Category drill-down** returning category metadata + totals + full **date-wise grouped logs**.
- `PATCH /api/v1/categories/:categoryId` — Rename (auto-syncs `categoryNameSnapshot` on historical expenses).
- `PATCH /api/v1/categories/:categoryId/archive` — Soft-archive.
- `PATCH /api/v1/categories/:categoryId/restore` — Restore archived category.

### Expenses (Daily Ledger)
- `POST /api/v1/expenses` — Accepts **either** `categoryId` **or** `categoryName` (auto-creates/restores the category inline if typed!) + `itemName`, `amount` (₹), optional `quantity`, `unit`, `expenseDate`, `seasonYear`, `paymentMode`, `vendorName`, `notes`, `receiptUrl`.
- `GET /api/v1/expenses?categoryId=&seasonYear=&from=&to=&paymentMode=&addedBy=&q=&groupBy=date|none&page=1&limit=25&sortOrder=desc` — Filtered ledger + summary totals + optional date-wise grouping.
- `GET /api/v1/expenses/export/csv` — Formula-injection-safe CSV export.
- `GET /api/v1/expenses/:expenseId` — Single entry details.
- `PATCH /api/v1/expenses/:expenseId` — Update (also supports inline `categoryName`).
- `DELETE /api/v1/expenses/:expenseId` — Soft delete (managers can delete only their own entries; owners can delete any).
- `PATCH /api/v1/expenses/:expenseId/restore` *(owner only)* — Restore soft-deleted entry.

### Analytics & Net Profit / Loss
- `GET /api/v1/analytics/pnl?seasonYear=&from=&to=` — Returns:
  - `cashflowPnL`: **Money Received from Mandals − Money Spent** (`PROFIT` / `LOSS` / `BREAKEVEN`, margin %)
  - `projectedSeasonPnL`: **Total Booked Order Value − Money Spent** (plus `totalPending` receivables!)
  - `expenses`, `revenueFromMandals`, and `topCategories`.
- `GET /api/v1/analytics/categories?seasonYear=&from=&to=` — Category spend & % share.
- `GET /api/v1/analytics/daily-trend?seasonYear=&from=&to=` — Merged date-wise expenses vs. mandal payments received.
- `GET /api/v1/analytics/yearly` — Year-over-year season P&L comparison.
- `GET /api/v1/analytics/revenue/mandals?seasonYear=` — Live mandal-wise booking & collected payment breakdown from BizFolio.

---

## Local Development & Tests

```bash
cp .env.example .env
npm install
npm test
npm run dev
```
