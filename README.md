# Setl-it — Split fair. Settle fast.

A full-stack social shared-expense manager with friend connections, group invitations, shareable invite links, profile discovery & local QR codes, multi-mode expense splitting (equal, exact amounts, percentages, by shares, and multiple payers), UPI deep-link & QR settlement flows with receiver confirmation, a non-mutating Fairness Simulator, expense comments & receipts, real-time updates via Server-Sent Events (SSE), and light/dark themes.

## Repository Structure

```text
Setl-it/
├── setlit-backend/              # Spring Boot 3.4.5 API (Java 21+, Security, JPA, Flyway V1–V6, PostgreSQL)
├── setlit-frontend/             # React 18 + TypeScript + Vite + TanStack Query v5 SPA (:5500)
└── setlit-frontend-vanilla/     # Archived prototype backup of the original HTML/JS frontend
```

## Key Capabilities

- **Expense Splitting & Simulator**: Equal, Exact amounts (with remaining ₹ counter), Percentage (with remaining % counter), and By Shares (`1x`, `2x`, …), multiple payers, repeating schedule metadata, receipt notes/images, and expense comments.
- **Balances & UPI Settlements**: Automatic debt simplification prioritizing your payments/receipts, `upi://pay` deep links, local scannable UPI QR generation (`qrcode`), receiver payment confirmation, and payment reminders.
- **Social & Group Controls**: Friend requests, QR profile links, shareable group invite links (`/join/:code`), role management (`Owner` / `Admin` / `Member`), leave group, balance warnings before member removal, and archive/restore groups.
- **Real-Time & Accessibility**: Spring Boot SSE stream (`GET /api/events`) with instant query invalidation, cookie + Bearer auth with CSRF (`X-XSRF-TOKEN`), responsive mobile bottom nav + card views, accessible dialogs, and dark mode (`theme-dark`).

## Running Locally

### Prerequisites
- **Java**: JDK 21+
- **Node.js**: Node.js 18+ and npm
- **Database**: PostgreSQL 15+ on port `5434` (configured in `setlit-backend/src/main/resources/application.yml`)

### 1. Start the Backend (`http://localhost:8080`)
```powershell
cd setlit-backend
.\mvnw.cmd spring-boot:run
```
Run backend tests (`132` tests):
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

### 3. Live Mode vs. Demo Mode
- **Live Account Mode**: Sign up with your name, email, 10-digit Indian or E.164 mobile number, and optional UPI ID (which can also be added later in Settings).
- **Offline Demo Mode**: Click **Use demo** on `/login` to explore a full sample workspace stored locally in `sessionStorage` (`setlit_demo_session` / `setlit_demo_store_v1`) with pre-populated groups, expenses, UPI settlement suggestions, and activity.
