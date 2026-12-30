# Expense Sculptor (WM) — Monorepo

Single repository housing the **BizFolio Expense Management** backend and (upcoming) frontend.

## Repository Structure

```text
Expense_sculptor/
├── BizFolio-Expense-Backend/    # Node.js (ESM) + Express + Dual-MongoDB API
├── render.yaml                  # Render Blueprint (backend deploy)
├── apprunner.yaml               # AWS App Runner config (backup backend deploy on AWS)
├── amplify.yml                  # AWS Amplify Hosting config (for future frontend/)
└── .gitignore                   # Root monorepo ignore rules (protects .env & node_modules)
```

## Deploying the Backend

### 1. Render (Primary or Backup)
- Connect `https://github.com/NeilBorikar/WM` in Render → **Blueprint** (reads root `render.yaml` automatically with `rootDir: BizFolio-Expense-Backend`), OR create a **Web Service** with:
  - **Root Directory:** `BizFolio-Expense-Backend`
  - **Build Command:** `npm ci --omit=dev`
  - **Start Command:** `npm start`
  - **Health Check Path:** `/api/v1/health/live`
- Set secrets in Render Environment Variables (never committed to Git):
  - `EXPENSE_MONGO_URI`
  - `BIZFOLIO_MONGO_URI`
  - `EXPENSE_JWT_SECRET`
  - `CORS_ORIGINS`

### 2. AWS Backup (App Runner / Elastic Beanstalk)
> **Important:** **AWS Amplify Hosting** is designed for static frontends & SSR web apps (ready via `amplify.yml` once `frontend/` is added) and cannot host a long-running Express/MongoDB backend server directly.
- For your **AWS backend backup**, use **AWS App Runner** (pointing to this repo using `apprunner.yaml`, or Docker via `BizFolio-Expense-Backend/Dockerfile`), setting the same secrets (`EXPENSE_MONGO_URI`, `BIZFOLIO_MONGO_URI`, `EXPENSE_JWT_SECRET`, `CORS_ORIGINS`) in App Runner environment variables.

## Local Development

```bash
cd BizFolio-Expense-Backend
npm install
npm test
npm run dev
```

Verify dual MongoDB readiness: `http://localhost:5001/api/v1/health/ready`.
