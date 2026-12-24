# Setl-it — Split fair. Settle fast.

A full-stack social shared-expense manager with friend connections, group invitations, profile discovery, profile QR codes, expense splitting (equal, exact, percentage), real-time balance calculations, automated settlement suggestions, fairness simulator, activity feeds, group budgets, CSV export, and multi-user real-time updates via Server-Sent Events (SSE).

The application comprises:
- **Frontend (`spliz-frontend`)**: Modern React 18, TypeScript, Vite, TanStack Query v5, and Server-Sent Events real-time client.
- **Frontend Vanilla Backup (`spliz-frontend-vanilla`)**: Pristine backup of the original vanilla HTML5, CSS3, and ES modules JavaScript frontend.
- **Backend (`spliz-backend`)**: Java 21, Spring Boot 3.4.5, Spring Security, Spring Data JPA, Flyway migrations, and PostgreSQL.

---

## 1. Stage 10.5: React Migration & Real-Time Updates Status

Stage 10.5 migrated the entire frontend to React with real-time SSE updates:
- **Architecture**: React 18 + TypeScript + Vite + TanStack Query v5.
- **Real-Time Pipeline**: Spring Boot Server-Sent Events (`GET /api/events`) with thread-safe user emitter mapping, 25-second heartbeats, 30-minute timeout, and multi-user event broadcast for friend requests, group invites, expenses, settlements, and balances.
- **Reactive UI**: TanStack Query automatically invalidates cache keys and displays contextual toast notifications when SSE events arrive—zero browser reloads needed.
- **Authentication**: Dual session cookie + JWT authentication with `credentials: 'include'`, CSRF protection (`CookieCsrfTokenRepository` / `X-XSRF-TOKEN`) on cookie-session writes, and `POST /api/users/me/password`.
- **OTP & Email Workflows**: `OtpDeliveryService` (development-only mock adapter active only when `!prod` and `SPLIZ_OTP_MODE=mock`, keyed HMAC-SHA256 verifiers, 5-minute expiry, attempt caps, rate limiting) and `EmailDeliveryService` (development outbox adapter + env-configured SMTP adapter stub) for email verification and password reset.
- **Styling Preservation**: 100% preservation of all CSS design tokens, typography, spacing, responsive layouts, and 35+ SVG icons.
- **Testing**: 129 backend tests passing (`BUILD SUCCESS`), including `Stage10RealTimeIntegrationTest`, `EventStreamControllerTest`, and `Stage11AuthHardeningTest`; 0 TypeScript errors.

---

## 2. Running Locally

### Prerequisites
- **Java**: JDK 21+ (Java 21 or Java 25)
- **Node.js**: Node.js 18+ and npm
- **Database**: PostgreSQL 15+ running on port `5434` (or configured via `application.properties`)
  - Database: `spliz`
  - User: `spliz_app`
  - Password: `splizadmin@2319`

---

### Step 1: Start the Backend

Open a terminal in `spliz-backend`:
```powershell
cd spliz-backend
.\mvnw.cmd spring-boot:run
```
The backend starts on `http://localhost:8080`.
The health endpoint is available at `GET http://localhost:8080/api/health`.

To run backend tests (129 tests):
```powershell
cd spliz-backend
.\mvnw.cmd test
```

---

### Step 2: Start the React Frontend

Open a second terminal in `spliz-frontend`:
```powershell
cd spliz-frontend
npm.cmd run dev
```
Open your browser to:
`http://localhost:5500`

The Vite development server runs on port 5500 and proxies `/api/*` calls directly to the Spring Boot backend at `http://localhost:8080`.

Allowed development origins configured in backend CORS:
- `http://localhost:5500` / `http://127.0.0.1:5500`
- `http://localhost:3000` / `http://127.0.0.1:3000`
- `http://localhost:8000` / `http://127.0.0.1:8000`
- `http://localhost:8080`

---

## 3. Real Backend Mode vs. Demo Mode

Setl-it supports two distinct operating modes:

### Real Backend Mode (Default for Registered Accounts)
- **Trigger**: Sign up with a new account via the "Create an account" form, or sign in with your registered email and password.
- **Behavior**: All operations (groups, members, expenses, splits, balances, settlements, friends, requests, activity, budgets, QR tokens, preferences, CSV exports) are executed against the Spring Boot REST API and stored in PostgreSQL.
- **Failure Handling**: If the backend is unreachable or returns an error, an error message/toast is displayed to the user. The application **never** silently replaces missing server data with demo fixtures.

### Demo Mode (Offline Preview)
- **Trigger**: Click **"Use demo"** on the login page.
- **Behavior**: Loads pre-populated mock data in the browser (`setlit_demo_session` / `demo@setlit.app`). This lets users explore the UI without running the PostgreSQL database or backend server.
- **Visual Indicator**: The dashboard footer displays `"Demo data stays in this browser"` with an amber indicator dot.

---

## 4. Supported Authentication Methods

| Method | Status | Details |
|---|---|---|
| **Email + Password** | **Implemented & Tested** | Validated, salted & hashed via Spring Security BCrypt. Full registration, login, password change, and forgot/reset flows connected. |
| **Session + JWT Bearer + CSRF** | **Implemented & Tested** | Dual-mode: Spring Security HttpOnly cookie session (`credentials: 'include'`) with `X-XSRF-TOKEN` CSRF protection, plus `Authorization: Bearer <token>`. |
| **Mobile OTP** | **Development Mock Adapter** | `POST /api/auth/otp/request` & `/verify` backed by `OtpChallenge` (HMAC-SHA256 verifier, 5-min expiry, attempt caps, rate limits). `DevelopmentOtpDeliveryService` logs codes locally (`!prod`, `SPLIZ_OTP_MODE=mock`) and never sends SMS or marks mobile verified. Real SMS requires wiring a `ProviderOtpDeliveryService`. |
| **Email Verification & Reset** | **Dev Adapter Implemented / SMTP Planned** | `EmailDeliveryService` issues 1-time SHA-256 hashed tokens (`DevelopmentEmailDeliveryService` logs links locally; `SmtpEmailDeliveryService` fails closed until wired to SMTP credentials via env vars). |

---

## 5. Architecture & Project Structure

```text
Setl-it/
├── spliz-backend/               # Spring Boot 3.4.5 Application (Java 21+)
│   ├── src/main/java/app/spliz/
│   │   ├── config/              # SecurityConfig (CORS, CSRF, Session/JWT)
│   │   ├── controller/          # REST controllers (Auth, User, Group, Expense, Friend, QR, SSE)
│   │   ├── dto/                 # Validated Request & Response DTOs
│   │   ├── entity/              # JPA Entities (User, Group, Expense, Share, Settlement...)
│   │   ├── repository/          # Spring Data JPA repositories
│   │   └── service/             # Domain logic, OTP/Email adapters, SSE emitter
│   └── src/main/resources/
│       ├── application.yml
│       └── db/migration/        # Flyway schema migrations (V1 through V5)
│
├── spliz-frontend/              # React 18 + TypeScript + Vite Frontend
│   ├── index.html
│   ├── vite.config.ts           # Dev server on :5500, /api proxy to :8080
│   └── src/
│       ├── components/          # Layout, modals, common UI & icons
│       ├── context/             # AuthContext, ToastContext
│       ├── hooks/               # useAuth, useEventStream (SSE), useToast
│       ├── lib/api/             # apiClient (CSRF + cookies + Bearer) & service wrappers
│       ├── pages/               # Overview, Groups, Friends, Expenses, Simulator, Settlements, Activity, Budget, Settings, Login
│       └── styles/              # Preserved CSS design system
│
└── spliz-frontend-vanilla/      # Pristine backup of original vanilla JS prototype
```

## What's included

### Existing expense management

- Overview dashboard with spending totals, personal balance, recent expenses, and settlement suggestions.
- My groups and group detail screens.
- Create/edit/delete expenses with equal, exact-amount and percentage splits.
- Expense-share validation and paise-level remainder handling in the demo.
- Settle-up suggestions separate from recorded payments.
- Fairness Simulator with current-vs-proposed shares and explicit confirmation.
- Activity history, budget tracking, category summaries, and CSV export.

### Friends, discovery, requests and groups

- **Friends & discover** page with four sections: My friends, Requests, Find people, and My QR.
- Friend requests are pending until accepted. Incoming requests have Accept/Decline controls; outgoing requests can be cancelled.
- Search supports partial names and exact-match mobile-number/UPI lookup. Demo directory entries carry individual discoverability flags; hidden identifiers do not return results. Mobile/UPI values are masked in profile result cards.
- A group owner can add an accepted friend directly. A non-friend is sent a group invitation and is not placed in the group until acceptance.
- Request management includes incoming/outgoing friend requests and group invitations, acceptance/decline/cancel controls, plus a clearly labelled **demo-only** simulated acceptance action for outgoing group invitations.
- Group detail links to group-specific settings. In the demo, the owner can edit group details/budget and view pending invites; settings for a group owned by someone else are read-only.
- Profile QR cards support download and share/copy-link actions. The included demo QR images contain opaque demo profile tokens, not raw mobile numbers or UPI IDs.
- QR camera and uploaded-image scanning use the browser's `BarcodeDetector` API where supported. Camera use requires permission and a secure context (localhost or HTTPS). If QR detection is not supported, the page offers manual demo-token lookup as a fallback.
- Privacy settings let the demo user opt in/out of discoverability by name, mobile and UPI, and choose whether accepted friends can see their email.

### Login and signup previews

- Email/password login screen.
- Mobile OTP login preview. The code `246810` is a **demo-only code** displayed in the page; no SMS is sent.
- Registration fields for name, email, mobile number, UPI ID, password and password confirmation.
- All discovery checkboxes begin unchecked to represent opt-in discoverability.
- The registration form validates the required fields, but it **does not create a real account** until Spring Boot's registration endpoint is connected.
- Demo account: `demo@spliz.app` / `spliz123`.

### Settings templates

The new Settings page includes six sections:

1. Profile & account — display name, email, mobile number and UPI ID.
2. App preferences — theme, date format, default split method, category and group.
3. Notifications — expenses, settlements, friend requests, group invites, budget alerts and email digest preferences.
4. Security & privacy — discovery opt-ins, email visibility, password/session placeholders and sign-out.
5. Data management — expense CSV export, settlement export, group review and account deletion review.
6. About & support — version/status, help, feedback, policy placeholders and a developer API connection test.

Group settings are accessed from an individual group detail page and are separate from personal settings.

## Run locally

No npm install or build step is required. Use an HTTP server because the application imports JavaScript modules.

### Python

```bash
cd spliz-frontend
python -m http.server 5500
```

Open <http://localhost:5500>. Sign in with the demo credentials, or use the mobile OTP preview (`246810`).

### VS Code

Open the project folder and run `login.html` / `index.html` through the Live Server extension.

## Demo behavior and limitations

- `localStorage` uses the key `spliz_demo_state`; the demo session is stored in session or local storage depending on the “keep me signed in” option. This is navigation scaffolding, **not secure authentication**.
- All searchable people are fictional sample profiles in the browser. Search is not backed by a live user database.
- Demo profile QR images are static assets generated for the fixed demo profile tokens. A real backend should issue unique, opaque, revocable profile tokens/QRs for each account.
- `BarcodeDetector` support varies by browser. Manual token lookup remains available when scanning isn't supported.
- The outgoing invitation action “Simulate acceptance” only demonstrates the state transition locally; no other account receives a request in this prototype.
- All user-facing save actions operate on demo/local state. A real backend must be authoritative for permissions, split totals, balances, settlements, invites and profile discoverability.
- Financial calculations should use integer paise in the Java backend. Do not trust amounts/shares/balances supplied by the browser without revalidation.

## Backend contract to implement

Recommended stack from the project specification: Java 21, Spring Boot, Spring Security, Spring Data JPA, PostgreSQL and Jakarta Bean Validation.

### Accounts and sessions

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` | Create user; validate unique email, mobile and UPI; store password hash; save discoverability preferences. |
| `POST` | `/api/auth/login` | Email/password login. |
| `POST` | `/api/auth/logout` | Invalidate session. |
| `GET` | `/api/auth/me` | Current authenticated profile. |
| `POST` | `/api/auth/otp/request` | Request an SMS OTP through a real provider, with rate limiting. |
| `POST` | `/api/auth/otp/verify` | Verify OTP and establish session. |
| `PATCH` | `/api/users/me` | Update profile/contact details and require verification when email/mobile changes. |
| `GET/PUT` | `/api/users/me/preferences` | Read/save preferences. |
| `GET/PUT` | `/api/users/me/privacy` | Read/save discoverability settings. |

### People search and friend requests

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/users/search?type=name&q=...` | Partial-name search only for discoverable profiles. |
| `GET` | `/api/users/search?type=mobile&q=...` | Exact mobile lookup, only for opted-in profiles. |
| `GET` | `/api/users/search?type=upi&q=...` | Exact UPI lookup, only for opted-in profiles. |
| `GET` | `/api/friends` | Accepted friends for the current user. |
| `GET` | `/api/friend-requests?direction=incoming` | Incoming friend requests. |
| `GET` | `/api/friend-requests?direction=outgoing` | Outgoing friend requests. |
| `POST` | `/api/friend-requests` | Send a request to a user ID. |
| `POST` | `/api/friend-requests/{requestId}/accept` | Accept an incoming request. |
| `POST` | `/api/friend-requests/{requestId}/decline` | Decline an incoming request. |
| `DELETE` | `/api/friend-requests/{requestId}` | Cancel a sent request. |
| `DELETE` | `/api/friends/{userId}` | Remove a friend without rewriting historical group records. |

Prefer opaque user IDs; never use mobile number or UPI ID as a public primary identifier. Do not reveal full identifiers in search responses. Add rate limits and abuse protection around search and request endpoints.

### Group invitations and access

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/groups/{groupId}/members` | Add an accepted friend directly when the caller is permitted by group policy. |
| `POST` | `/api/groups/{groupId}/invitations` | Invite a non-friend; pending invitation does not grant membership. |
| `GET` | `/api/group-invitations?direction=incoming` | List invitations received. |
| `GET` | `/api/group-invitations?direction=outgoing` | List invitations sent. |
| `POST` | `/api/group-invitations/{invitationId}/accept` | Accept invitation and establish membership. |
| `POST` | `/api/group-invitations/{invitationId}/decline` | Decline invitation. |
| `DELETE` | `/api/group-invitations/{invitationId}` | Cancel an outgoing invitation if permitted. |
| `GET/PUT` | `/api/groups/{groupId}` | Read/update group metadata after verifying group role. |
| `GET` | `/api/groups/{groupId}/members` | List current members and roles. |

Every group-related endpoint must verify the authenticated user's membership and role server-side. UI hiding alone is not access control.

### QR profiles

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/users/me/profile-qr` | Return the current user's QR payload/image or a signed profile link. |
| `GET` | `/api/profile-tokens/{token}` | Resolve a valid public profile token to the limited profile fields permitted for discovery. |

QR payloads must contain an opaque profile token or profile URL, not a user's mobile number or UPI ID. Tokens should be high entropy, revocable/rotatable, and not grant access to private group data. QR image generation can be in the backend or an approved client library after account identity is established.

### Remaining existing workflows

Connect the existing group, member, expense, balance, settlement, simulator-preview/apply, budget, activity and CSV screens to the API endpoints in the original project specification. The Fairness Simulator preview endpoint must be non-mutating. Suggested settlements are not completed payments until separately recorded.

## Project structure

```text
spliz-frontend/
├── index.html
├── login.html
├── README.md
├── assets/
│   └── qr/                  # fixed demo profile QR PNGs
├── css/
│   ├── styles.css           # existing app theme/components
│   ├── auth.css             # login/register/OTP layout
│   └── social.css           # friends, QR, settings and group settings
└── js/
    ├── api.js               # configurable API URL and connection test
    ├── app.js               # dashboard/pages and demo workflows
    └── auth.js              # demo login, signup validation and OTP preview
```

## Reset the demo

Open browser developer tools → Application → Local Storage → your localhost origin, remove `spliz_demo_state`, and refresh. Remove `spliz_demo_session` from Session Storage or Local Storage to reset the demo sign-in state.

## Design principles

- Human-readable labels, restrained accent colour, compact cards and clear tables.
- Friend and group membership require explicit acceptance when specified; nothing silently connects strangers.
- Mobile/UPI lookup is exact-match and opt-in in the UI prototype.
- Group settings are separate from personal preferences; demo UI distinguishes owner settings from read-only group access.
- Suggested transfers are not represented as completed payments.
- Every unfinished backend-driven control is labelled as a placeholder or demo-only action.
