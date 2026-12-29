# onepe_admin

The OnePe admin CMS (Phase B). A separate web app for staff: it is never part of the consumer app that ships to the
app stores. It talks only to the backend's `/cms/*` routes, which have their own accounts, tokens and audit log.

Stack: Vite 8, React 19, MUI 7, TanStack Query 5, React Router 7, axios, `qrcode` (TOTP enrolment QR).

## Run it locally

1. Backend running with the CMS settings (`CMS_JWT_SECRET`, `CMS_TOTP_KEY` in `onepe_be/.env`) and the Phase B
   migration applied. Create the first admin once: `cd ../onepe_be && yarn cms:create-admin`.
2. `npm install`
3. `npm run dev` and open <http://localhost:3001>.

The dev server proxies `/cms/*` to the backend (`http://localhost:4000` by default; override with `API_PROXY_TARGET`
in `.env.local`, see [example.env](example.env)). The browser therefore sees one origin, and the refresh cookie needs no
CORS setup.

First sign-in: email and password, then scan the QR code with an authenticator app (Google Authenticator, Microsoft
Authenticator, 1Password…) and enter its 6-digit code. Later sign-ins ask only for the code.

## Commands

| Task | Command |
|---|---|
| Dev server (port 3001) | `npm run dev` |
| Typecheck | `npm run typecheck` |
| Production build (`dist/`) | `npm run build` |
| Serve the build locally | `npm run preview` |
| Format | `../onepe_be/node_modules/.bin/prettier --write "src/**/*.{ts,tsx}"` (uses `.prettierrc`) |

There is no unit test runner. The end-to-end check is a Playwright journey run against a real backend; what it covers
is listed in [../docs/phase-b-cms.md](../docs/phase-b-cms.md).

## Pages

| Page | Who sees it | What it does |
|---|---|---|
| Sign-in | everyone | Password, then TOTP (QR enrolment the first time) |
| Dashboard (home) | all | Today's money (owed to users, top-ups, recharges, customers), pending work, warnings, 30-day charts with a table view each |
| Daily report | all; Rebuild: super admin | One IST day's frozen figures; CSV download; print to PDF |
| Pending recharges | all; acting: super admin, admin | Open recharges oldest first, parked ones marked; check status now; ask to mark successful/failed (allowed once parked or 10 min old) |
| Approvals | all; deciding: super admin, admin | Money-action requests: waiting, mine, all; approve (runs it), reject with a note, withdraw your own. Menu count of requests waiting for you |
| Flagged top-ups | all; review: super admin, admin | Top-ups flagged by the webhook rules; mark reviewed with a note |
| Plan price alerts | all; acting: super admin, admin | Recharges refused because the plan's price had changed: refresh the plans, stop or restart selling the plan, mark handled with a note |
| Alerts | super admin | Owner alerts for manual money actions, account actions and reviews; menu badge and header button; mark seen |
| Rewards account | all; asking: super admin, admin; settings: super admin | The company money that pays for rewards: free, set aside, every movement; add or take out money, which a second admin approves; low balance warning and yearly limit per customer |
| Bank check | super admin, admin; correcting: super admin | A day's closing balance against what users were owed plus the rewards account, with the gateway money not paid in yet; shortfalls need an explanation and alert the owner; 30-day history |
| Customers | all; account actions: super admin, admin | Find by phone; wallet, ledger, transactions, devices, staff actions; suspend, unsuspend, sign out everywhere (with a reason) |
| Transactions | all; CSV export: super admin, admin | Top-ups and recharges with filters (kept in the address bar) and a detail page per record |
| Ledger | all; CSV export: super admin, admin | Every wallet balance change, with filters |
| Header search | all | Exact phone number or any money reference; one hit opens it |
| Banners | all roles; editing: super admin, admin, editor | Create, edit, switch on/off, delete home-screen banners; views, clicks, CTR |
| App services | all; editing as above | The app's services: create, edit, switch on or off, import a JSON list. Icon, screen and companies are chosen from what the app has (`lib/services.ts`) |
| Billers | all; switching: super admin, admin, editor | Companies bills can be paid to, from the bill provider; switch each one on or off |
| Rewards | all; settings and prizes: super admin; coupon codes: also admin | Invite money and scratch cards: budget, amounts, limits, the one prize per card type, brand coupons and their codes, what was given and paid |
| Rewards report | all; CSV: super admin, admin | What was given between two days, cost per new customer, and who received most |
| Search items | all; editing as above | What the app's search can find |
| Payments & providers | all; editing: super admin, admin | Gateways: on/off, default, JSON settings editor checked by the server. Recharge providers: on/off, priority, success rates |
| CMS users | super admin | Create admins, change role/status/password, reset 2FA |
| Audit log | super admin | Every CMS write and sign-in, with before/after |

Hiding controls by role is only for convenience: the backend checks the role on every request.

Each signed-in page is its own chunk, loaded when it is first opened (`page()` in `src/App.tsx`). Add a new page the same way. If a page file fails to load, for example in a tab left open across a deploy, `PageErrorBoundary` shows a Reload message and the menu keeps working.

## Layout

- Sidebar: from 900 px wide it stays on the page and folds to a strip of icons (button at the left of the header). The
  choice is saved in this browser; until then it is folded on tablets and open from 1200 px. Below 900 px the same menu
  slides in over the page.
- Header: search, alerts bell (super admin) and the account menu with **Sign out**.
- Build pages from the shared parts: `components/Cards.tsx` (`SectionCard`, `Facts`, `RowCard`, `ActionRow`),
  `components/FilterPanel.tsx` (folds behind a button on phones), `components/PageState.tsx` (page header, loading, error
  and empty states) and `components/icons.tsx` (inline SVGs, no icon package).
- Full screen: header button, or the account menu on phones. Hidden where the browser doesn't offer it (iPhone).
- Theme: light, dark or the device's setting, saved in this browser. The header button switches light and dark; the
  account menu has all three (on phones, only there). Printing always uses light. In code read the active theme with
  `useColorScheme()`, never `prefers-color-scheme`.
- Long lists (Transactions, Ledger, Customers): `useNumberedList` with `<NumberedList>` (`components/Paging.tsx`). Page,
  rows per page and filters are in the address bar. From page 2 on, the list stays as it was when page 1 was opened.
  Up to 50,000 rows can be opened; filters reach the rest. Work queues (Alerts, Approvals, Flagged top-ups, Plan price
  alerts) keep "Load more", because staff empty them from the top.
- Colours, text sizes and touch sizes are set in `theme.ts`. Show times with `formatDateTime` (India time).
- Long form dialogs use the whole screen on phones: `fullScreen={useCompactScreen()}`.

## How sessions work

- The access token (15 min) is kept in memory only, never in `localStorage`.
- The refresh token is an httpOnly, `SameSite=Strict` cookie scoped to `/cms/auth`. It rotates on every refresh, and
  reusing an old one ends the session. Sessions end after 8 h without use and 24 h after sign-in.
- A page load restores the session from the cookie. A 401 on any call triggers one shared refresh and a retry. Only a
  refused refresh (401) signs the admin out; a network error or rate limit shows a retry instead.

## Deploying

Build with `npm run build` and serve `dist/` as a static single-page app (every unknown path serves `index.html`).
Serve it on the same site as the API, so the `SameSite=Strict` cookie is sent: either behind the same origin with
`/cms` proxied to the backend (leave `VITE_API_BASE_URL` empty), or on a sibling subdomain with `VITE_API_BASE_URL`
set to the API origin. A sibling origin also needs the backend's CORS allowlist (M12.3, not done yet).
