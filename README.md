# Subora Frontend

React + TypeScript (strict) + Vite + Tailwind + React Router + TanStack Query.

Subora tracks free trials and subscriptions alongside a **guard card** (virtual card) that stays
frozen until you unfreeze it for a charge. No secrets live in the frontend — the backend owns all
provider keys, webhook secrets and card storage.

## Setup on Windows with WSL 2

Run these commands inside an Ubuntu (WSL 2) terminal, preferably with the project under your Linux
home directory (for example `~/projects/subora-frontend`) rather than `/mnt/c/...` for faster file
watches and builds.

### 1. Install Node.js

```bash
sudo apt update
sudo apt install -y curl git build-essential
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.bashrc
nvm install 24
nvm use 24
node -v && npm -v
```

If Node was installed on Windows only, `node.exe` is slower from WSL and has different path
semantics — install Node inside WSL as above.

### 2. Start the backend

Clone and start `https://github.com/AppeiYA/subora-backend` following its README (Docker Desktop
with WSL 2 integration enabled, `docker compose up -d --build`, migrations). Its default CORS origin
is `http://localhost:5173`, which matches this Vite dev server. The API listens on
`http://localhost:8080` and serves `/api/v1`.

Check it:

```bash
curl http://localhost:8080/api/healthz
```

### 3. Configure this frontend

```bash
cp .env.example .env
```

| Variable | Meaning |
| --- | --- |
| `VITE_API_URL` | Backend origin, e.g. `http://localhost:8080`. `/api/v1` is appended automatically (unless already present). |
| `VITE_DEMO_MODE` | `true` in local development shows the "Demo: no real money" banner, **Simulate payment** and **Simulate purchase** buttons, and hides `pay_address` and checkout links. Always compiled out of production builds. Mock cards also show **Simulate purchase** in staging. |
| `VITE_MOCK_CARDS` | `true` uses the typed in-memory `cards.mock.ts` implementation instead of the live card API. Auth and subscriptions always use the live API. Card mocks work only in demo, staging and test mode, and never on a live production backend. |
| `VITE_STAGING` | `true` marks the backend as staging. Localhost and URLs with `staging` or `test` in the host count as staging too. Staging and demo mode show **Simulate payment** and test-address notes. A live production backend hides them and shows real payment copy only. |

`.env` is gitignored. Do not put secrets in `VITE_*` variables — Vite embeds all of them in the
browser bundle.

### 4. Run, test and build

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: unit tests in src/ and user-flow tests in tests/
npm run lint       # includes the rule blocking fetch outside services/http
npm run build      # strict tsc -b + production Vite build
```

## Architecture

One-way dependency flow: **page / component → hook → service → http client**.

```
src/
  app/                 router, providers, protected route
  services/
    http/              client.ts (only fetch), errors.ts, session.ts (tokens, single refresh)
    auth.service.ts    subscriptions.service.ts   cards.service.ts   index.ts
    cards.mock.ts      in-memory card mock (VITE_MOCK_CARDS only)
tests/                 user-flow tests (auth, subscriptions, cards) and staging flow tests
  types/               api.ts (snake_case DTOs), domain.ts (camelCase domain types)
  features/
    auth/              pages, components, hooks
    dashboard/         pages
    subscriptions/     pages, components, hooks
    cards/             pages, components, hooks (including useCardSecrets)
  components/          shared UI and states
  lib/                 money.ts, dates.ts, validation.ts, env.ts
```

- `services/http/client.ts` is the only file allowed to call `fetch`; ESLint enforces this.
- Services own routes and snake_case ↔ camelCase mapping and expose typed interfaces.
- `services/index.ts` selects each service once; screens never know which one is active.
- There is no mock fallback. When the backend is down or returns 5xx, the screen shows the real
  error. The only mock is the typed card mock selected by `VITE_MOCK_CARDS=true` in demo, staging
  and test mode.
- Hooks own query keys, `useQuery`/`useMutation` and invalidation.
- The open card order ID is saved in `localStorage` under
  `subora.open_order_id:<userId>`, one key per user. After a reload, the cards screen reads the
  key for the signed-in user and resumes polling. The key is removed on logout, when the order
  reaches a final status, and when the backend returns 404 for the saved order. The order status
  response carries the payment fields while the order is open, so the amount, expiry, deposit
  address and checkout link stay visible after a reload (demo mode still hides address and link).
- Reveal and codes bypass TanStack Query: `useCardSecrets` holds them in component state only,
  fetched on a button press and cleared after 60 seconds (or on unmount).
- Refresh tokens are single-use: `session.ts` runs one refresh at a time via a single-flight promise
  and the Web Locks API across tabs, re-reads storage inside the lock, and makes waiting requests
  use the new token. `client.ts` retries a failed protected request exactly once; rate-limited auth
  routes (`/auth/login`, `/register`, `/refresh`, `/logout`) are never auto-retried.

## Honest limits

- Subora does **not** cancel subscriptions for you.
- A frozen card is intended to block charges, but that behaviour is **not yet tested** against real
  providers — do not rely on it to block every charge.
- Loading money onto a card may **not be refundable**. The UI warns before ordering and unfreezing.

## Deployment notes

- `vercel.json` rewrites every path to `/index.html`, so deep links such as `/dashboard` and
  `/login` work on Vercel.
- The backend's `/dev/...` test routes are not production features. In demo and staging mode,
  the order screen shows a "Simulate payment" button and test-address notes for open orders.
  On a live production backend these controls are hidden. Set `VITE_STAGING=true` in Vercel when
  the build points at a staging backend (or use an API host that contains `staging` or `test`).

## Differences between the task description, OpenAPI spec and backend code

The frontend follows the OpenAPI document (`subora-api.json`):

1. `POST /auth/register` returns a token pair (201, `TokenEnvelope`). The service saves the tokens
   and signs the user in right away. The staging backend returns only the user, so when tokens are
   missing the service calls `POST /auth/login` with the same credentials to get tokens.
2. List endpoints wrap their array in `data.items`: `GET /subscriptions`, `GET /cards` and
   `GET /cards/{id}/transactions`. The staging backend returns a bare array. `toItems()` in
   `src/services/http/client.ts` accepts both shapes.
3. `PUT /subscriptions/{id}/card` is a real service method; with `VITE_MOCK_CARDS=true`, linking a
   mock card is kept in memory so the screen still works.
4. `GET /cards/pricing` returns `{online_card: {card_issue_minor, topup_fee_percent,
   topup_fixed_fee_minor, topup_min_minor}}`, wrapped rather than flat; `cards.service.ts` unwraps it.
5. `GET /cards/orders/{id}` returns the payment fields (`checkout_url`, `pay_address`, `pay_amount`,
   `pay_amount_minor`, `pay_currency`, `pay_network`, `expires_at`) while the order is not final,
   and omits them once the order is final. The service maps all of them, and the cards screen uses
   the latest response so a reload still shows the payment details.
6. `POST /cards/orders` omits `checkout_url`, `pay_address`, `pay_amount`, `expires_at` when not yet
   available and also returns `pay_amount_minor`, `pay_currency`, `pay_network`.
7. `GET /cards/{id}/codes` returns `{codes: [...], wallet_code_status?}` rather than a bare array.
8. `POST /dev/cards/orders/{id}/pay` returns the status-only `{id, status, card_id?}`. The sandbox
   route `POST /dev/cards/{id}/activate` exists in OpenAPI but the frontend does not call it.
9. `Subscription.card_id` may be absent or `null`; the DTO accepts both. `Card.last4` and
   `balance_minor` are handled defensively for `null`.

## Verification status

- `npm run build`, `npm test` (57 tests: 31 unit tests in `src/` and 26 flow/staging tests in
  `tests/`), `npm run lint` pass.
- The ESLint `fetch` restriction was checked by linting a temporary file outside `services/http`.
- Register, login, `/auth/me`, `/auth/refresh`, logout, create subscription, list subscriptions,
  field-level validation errors and `PUT /subscriptions/{id}/card` (404 for unknown card) were
  verified against the real backend running locally in Docker.
- The card screens were exercised through the typed mock service (pricing → order → simulated
  payment → freeze/unfreeze → reveal → codes → transactions → simulated purchase). The real card
  endpoints and `/dev` routes could **not** be verified against a live Vibed account; no test API key
  was available. Freeze-decline behaviour on real providers remains untested.
- Demo strings were checked to be absent from the production bundle even when built with
  `VITE_DEMO_MODE=true`.
- A headless Chrome smoke run exercised register → login → dashboard → add/list subscription →
  card order → simulated payment → frozen card controls with no console errors; the 429 UI
  (`Too many attempts, try again later`) was also observed when the backend rate limit was hit.
