# Expense Sculptor — Mobile Frontend (Expo + React Native + TypeScript)

Mobile app for the **BizFolio Expense Management Backend** (`https://wm-cute.onrender.com/api/v1`). Built with **Expo SDK 54**, **React Native 0.81**, **TypeScript**, and **EAS CLI**.

## Features

- **Omnichannel BizFolio Auth:** Sign in with your existing BizFolio mobile number and password (`POST /api/v1/auth/login-bizfolio`), or register a new workshop account directly through BizFolio (`POST /api/v1/auth/register`). Automatically isolates the Expense JWT inside `expo-secure-store` (with `AsyncStorage` fallback on web).
- **Dashboard:** Season selector, live Cashflow Net P&L (`Received from Mandals − Spent`), Projected Season P&L, Received / Spent / Pending KPIs, top spending categories, recent daily logs, and quick-add button.
- **Daily Ledger:** Date-wise grouped expense logs with search, season filter, payment mode chips, owner deleted-item filter + restore, and CSV export/share.
- **Add / Edit Expense:** Live typeahead `CategoryPicker` (`GET /api/v1/categories?q=...`) with one-tap inline creation (`+ Add "<name>"`), amount, optional quantity/unit, Today/Yesterday quick date buttons, season year, payment mode, vendor, notes, and soft delete.
- **Categories & Drill-Down:** Active and archived category tabs, inline category creation, spend totals, and full per-category date-wise logs with rename (syncing historical labels) and archive/restore actions.
- **P&L Analytics:** Realized vs Projected P&L cards, daily cashflow bar chart, category share breakdown, year-over-year comparison, and live mandal revenue from BizFolio.
- **Profile & Team:** Live BizFolio user profile, workshop team directory, owner-configurable default season year, live dual-database readiness check (`/api/v1/health/ready`), and sign out.

## Architecture

```text
frontend/
├── App.tsx                       # Root SafeAreaProvider, AuthProvider, StatusBar, Navigator, Toast
├── index.ts                      # Expo entry point
├── app.json                      # Expo config (scheme, plugins, Android/iOS IDs, extra.apiUrl)
├── eas.json                      # EAS Build profiles (development, preview APK, production AAB)
├── assets/                       # App icon, adaptive icon, splash icon, favicon
└── src/
    ├── config/env.ts             # Normalizes EXPO_PUBLIC_API_URL -> /api/v1, 35s cold-start timeout
    ├── theme/theme.ts            # Colors, spacing, radii, shadows, payment mode labels
    ├── types/                    # API envelopes, domain models, navigation param lists
    ├── utils/                    # INR formatting, date helpers, SecureStore wrapper, error parser
    ├── api/                      # Axios client + typed modules (auth, workspace, categories, expenses, analytics, health)
    ├── context/AuthContext.tsx   # Session hydration, silent /auth/me validation, login/register/logout
    ├── components/               # Reusable UI primitives, CategoryPicker, ExpenseRow, MiniBarChart
    ├── navigation/               # AuthStack, MainTabs (safe-area aware), RootNavigator
    └── screens/                  # auth, dashboard, expenses, categories, analytics, profile
```

## Configuration

The backend URL defaults to `https://wm-cute.onrender.com/api/v1` via `.env`, `app.json` (`extra.apiUrl`), and `eas.json` (`build.*.env.EXPO_PUBLIC_API_URL`).

To point at another environment, create or edit `.env` (see `.env.example`):

```env
EXPO_PUBLIC_API_URL=https://wm-cute.onrender.com/api/v1
```

## Local Development (Expo Go)

```bash
cd frontend
npm install
npx expo start
```

Scan the QR code with **Expo Go** on Android or iOS. Note that Render free-tier instances may take ~20–35 seconds to wake up on the first request; the Axios client is configured with a `35000ms` timeout.

## Type Checking

```bash
npm run typecheck
```

## Building with EAS CLI

Make sure you have `eas-cli` installed (`npm install -g eas-cli`), then:

```bash
cd frontend
eas login
eas init
```

- **Installable Android APK (Preview / Testing):**
  ```bash
  eas build --platform android --profile preview
  ```
- **Google Play Android App Bundle (Production):**
  ```bash
  eas build --platform android --profile production
  ```

`preview` and `production` profiles in `eas.json` automatically inject `EXPO_PUBLIC_API_URL=https://wm-cute.onrender.com/api/v1`.
