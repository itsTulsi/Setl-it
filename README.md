# Setl-it — Split fair. Settle fast.

**Live App:** [setl-it.vercel.app](https://setl-it.vercel.app) (full-stack on Vercel Services + Neon Postgres)

Setl-it is a full-stack social shared-expense manager built with **React 18**, **TypeScript**, **Vite**, and **Spring Boot 3.4.5** (**Java 21**) backed by **PostgreSQL** and **Flyway** (`V1`–`V6`). Track group spending, split bills with precision, simplify debts into minimal transfers, settle via UPI QR/deep links with receiver confirmation, and get live updates over Server-Sent Events (SSE) — or explore immediately using **Offline Demo Mode**.

---

## Architecture Overview

```mermaid
flowchart LR
    User["Browser / Mobile PWA"] --> SPA["setlit-frontend (React 18 + TypeScript + Vite 6)"]

    subgraph ClientState["Client State & Offline Mode"]
        SPA --> TQ["TanStack Query v5 Cache"]
        SPA --> Demo["Stateful Demo Store (sessionStorage)"]
    end

    SPA -- "REST + Cookies + X-XSRF-TOKEN" --> Proxy["Vite Dev Proxy (:5500) / Vercel Services (/api/*)"]
    SPA -- "GET /api/events (SSE)" --> Proxy

    Proxy --> Security["Spring Security (JWT Cookie / Bearer + CSRF)"]
    Security --> Controllers["12 REST Controllers (/api/*)"]

    subgraph BackendServices["setlit-backend (Spring Boot 3.4.5 Container / Java 21)"]
        Controllers --> Ledger["Expense Split & Debt Simplifier"]
        Controllers --> Social["Groups, Invites, Friends & QR Tokens"]
        Controllers --> Events["SSE Event Broadcaster"]
    end

    BackendServices --> DB[("PostgreSQL 17 (Local / Neon Serverless) + Flyway V1-V6")]
```

---

## Expense Split & UPI Settlement Flow

```mermaid
sequenceDiagram
    actor Payer as Group Member
    participant UI as Setl-it Frontend
    participant API as Spring Boot API
    participant DB as PostgreSQL
    actor Receiver as Recipient

    Payer->>UI: Add Expense (Equal / Exact / % / By Shares)
    UI->>API: POST /api/groups/{groupId}/expenses
    API->>DB: Persist Expense + Participant Splits
    API-->>UI: Broadcast SSE update (GET /api/events)
    UI->>UI: Recompute net positions & simplified transfers

    Payer->>UI: Open Settle Up -> Pay via UPI
    UI->>UI: Generate upi://pay link & local scannable QR
    Payer->>UI: Record Settlement
    UI->>API: POST /api/groups/{groupId}/settlements
    API->>DB: Save Settlement (status = PENDING / CONFIRMED)

    Receiver->>UI: Confirm Receipt
    UI->>API: POST /api/groups/{groupId}/settlements/{id}/confirm
    API->>DB: Mark settlement confirmed
    API-->>UI: Broadcast SSE event -> refresh balances
```

---

## UI Screenshots

### Sign In & Offline Demo Mode
Clean split-screen authentication supporting email/password login, signup with optional UPI ID, mobile OTP sign-in, and instant one-click **Use demo** entry.

![Setl-it Sign In Screen](docs/screenshots/login.png)

### Workspace Overview
At-a-glance net balance summary, 7-day spending pulse chart, simplified settle-up snapshot, unified search bar, notifications popover, and space switcher.

![Setl-it Overview Dashboard](docs/screenshots/overview.png)

### Expense Ledger & Split Detail Modal
Supports Equal, Exact amounts, Percentage, and By Shares (`1x`, `2x`, ...) splits, multiple payers, CSV export, and per-expense inspection with comments.

![Setl-it Expense Detail Modal](docs/screenshots/expenses.png)

### Settle Up & UPI Payments
Debt simplification reduces group balances to the fewest transfers, surfaces each payee's UPI ID, generates local scannable UPI QR codes, and supports payment reminders & confirmation.

![Setl-it Settle Up View](docs/screenshots/settlements.png)

### Dark Mode
Full light/dark theme toggle (`theme-dark`) across navigation, cards, charts, and modals.

![Setl-it Dark Mode Overview](docs/screenshots/dark-mode.png)

### Mobile Responsive Layout
Adaptive mobile navigation with drawer menu, card-based expense list, and a bottom navigation bar with quick-add CTA.

![Setl-it Mobile Responsive View](docs/screenshots/mobile.png)

---

## Key Capabilities

- **Multi-Mode Expense Splitting & Fairness Simulator**: Equal, Exact amounts (with remaining ₹ counter), Percentage (with remaining % counter), and By Shares (`1x`, `2x`, ...), plus multi-payer support, repeating schedule metadata, receipt notes/images, comments, and a non-mutating **Fairness Simulator**.
- **Minimal-Transfer Settlements & UPI Integration**: Automatic debt simplification prioritizing your payments/receipts, `upi://pay` deep links, local scannable UPI QR generation (`qrcode`), receiver payment confirmation, and payment reminders.
- **Social & Group Controls**: Friend requests, QR profile links, shareable group invite links (`/join/:code`), member roles (`Owner` / `Admin` / `Member`), leave-group support, balance guards before removing members, and archive/restore groups.
- **Real-Time Sync & Hardened Auth**: Spring Boot SSE stream (`GET /api/events`) via `@microsoft/fetch-event-source` for instant TanStack Query cache invalidation, JWT cookie + Bearer support with CSRF (`X-XSRF-TOKEN`), and a self-contained stateful demo store when exploring offline.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, TypeScript 5.7, Vite 6.2, React Router v6, TanStack Query v5 |
| **Realtime & QR** | `@microsoft/fetch-event-source` (SSE), `qrcode` (client-side UPI & profile QR) |
| **Backend** | Spring Boot 3.4.5 (Java 21), Spring Security, Spring Data JPA, Jakarta Validation |
| **Auth** | JJWT (`0.12.6`), HTTP-only JWT cookies + CSRF token (`X-XSRF-TOKEN`) |
| **Database & Migrations** | PostgreSQL 17 / Neon Serverless Postgres, Flyway migrations (`V1` through `V6`) |
| **Hosting** | Vercel Services (`setlit-frontend` Vite SPA + `setlit-backend` container at [setl-it.vercel.app](https://setl-it.vercel.app)) + Neon Postgres |

---

## Repository Structure

```text
Setl-it/
├── docs/
│   └── screenshots/             # UI screenshots referenced in README
├── vercel.json                  # Vercel Services routing (/api/* -> backend container, /* -> frontend)
├── setlit-backend/              # Spring Boot 3.4.5 API (Java 21+, Security, JPA, Flyway V1–V6)
│   ├── Dockerfile.vercel        # Multi-stage OCI container build for Vercel Functions
│   └── src/main/
│       ├── java/app/spliz/controller/   # Auth, Events (SSE), Expenses, Friends, Groups, Invites, Profile QR, Users
│       └── resources/db/migration/      # Flyway migrations V1–V6
├── setlit-frontend/             # React 18 + TypeScript + Vite SPA (:5500)
└── setlit-frontend-vanilla/     # Archived prototype backup of the original HTML/JS frontend
```

---

## Running Locally

### Prerequisites
- **Java**: JDK 21+
- **Node.js**: Node.js 18+ and npm
- **Database**: PostgreSQL 15+ listening on port `5434` (configured in `setlit-backend/src/main/resources/application.yml`)

### 1. Start the Backend (`http://localhost:8080`)
```powershell
cd setlit-backend
.\mvnw.cmd spring-boot:run
```

Run the backend test suite (`135` tests):
```powershell
cd setlit-backend
.\mvnw.cmd test
```

### 2. Start the React Frontend (`http://localhost:5500`)
```powershell
cd setlit-frontend
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:5500`. Vite proxies `/api/*` requests directly to the Spring Boot server on `http://localhost:8080`.

Build production bundle:
```powershell
cd setlit-frontend
npm.cmd run build
```

### 3. Live Mode vs. Offline Demo Mode
- **Live Account Mode**: Sign up with your name, email, 10-digit Indian or E.164 mobile number, and optional UPI ID (which can also be added later in Settings) — works both locally and live at [setl-it.vercel.app](https://setl-it.vercel.app).
- **Offline Demo Mode**: Click **Use demo** on `/login` to explore a stateful sample workspace persisted in `sessionStorage` (`setlit_demo_session` / `setlit_demo_store_v1`) with pre-populated groups, expenses, UPI settlement suggestions, and activity.
