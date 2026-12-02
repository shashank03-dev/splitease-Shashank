# SplitEasy

A full-stack shared-expense manager for friends, flatmates, and travel groups. Built as the **CodGen MERN Full Stack internship** project.

- **Repository:** [github.com/shashank03-dev/splitease-Shashank](https://github.com/shashank03-dev/splitease-Shashank)

SplitEasy lets a signed-in user create private groups of 2–6 people, log who paid for what, see each person's equal share and net balance, correct expenses, and follow a clear “who pays whom” settlement plan.

Every group is owned by one account, and every group and expense route is protected by JWT authentication. Another user's data always returns `404`, so the API never reveals that it exists.

## Current features

### Accounts and sessions

- Register and log in through the React interface.
- Store passwords as bcrypt hashes, never as plaintext.
- Issue a signed seven-day access token on registration and login.
- Restore a session on refresh with `GET /api/auth/me`.
- Log out immediately from the header.
- Clear the session automatically when any authenticated request returns `401`.
- Keep a selected group open across a refresh with `sessionStorage`.
- Show inline validation, loading, empty, success, and recoverable error states.

### Private groups

- Create, list, open, and delete groups from the dashboard.
- Use 2–6 uniquely named members per group.
- Scope every list and mutation to the authenticated owner from the JWT.
- Delete a group and all of its expenses together.
- Render the same interface on mobile, tablet, and desktop widths.

### Group expenses

- Add an expense with a description, amount, and payer.
- Resolve the payer against the current group's member names.
- List expenses newest first.
- Edit the description, amount, and payer in place.
- Delete an expense without reloading the page.
- Calculate totals, balances, and settlements after every change.
- Preserve the open ledger and its data across a browser refresh.

### Split calculations

- Display total spent, equal share, and group size.
- Show paid amount, share, and balance for every member.
- Keep all arithmetic in integer paise to avoid floating-point drift.
- Assign leftover paise deterministically when a total does not divide evenly.
- Suggest a short list of payments that settles the group exactly.
- Include text markers and screen-reader sentences, so meaning never depends on colour or animation alone.

## Technology

| Area | Technology |
| --- | --- |
| Client | React 19, Vite 8, JavaScript/JSX |
| Styling | CSS custom properties, Grid, Flexbox, media queries |
| Client state | React hooks, `localStorage` for the JWT, `sessionStorage` for the open group |
| Server | Node.js, Express 5 |
| Database | MongoDB via Mongoose 9 |
| Authentication | bcryptjs, jsonwebtoken (HS256, seven-day access tokens) |
| Client tests | Node's built-in test runner |
| Server tests | Postman / Newman collection |
| Linting | ESLint 10 with React Hooks and React Refresh rules |
| Deployment | Vercel (Vite client + Express API as serverless functions), MongoDB Atlas |

## Architecture

```text
┌──────────────────────────────────────────────────────────────┐
│ React client                                                 │
│                                                              │
│ AuthScreen ── useAuth ── authApi ── localStorage JWT         │
│                                                              │
│ AuthenticatedApp                                             │
│   ├── Header                                                 │
│   ├── GroupsPage ── useGroups ── groupsApi                    │
│   └── GroupPage ── useGroupExpenses ── groupExpensesApi       │
│          ├── ExpenseManager                                  │
│          ├── balanceUtils (totals, balances, settlements)    │
│          └── ExpenseForm / ExpenseList / SettlementPlan      │
│                                                              │
│ All HTTP requests go through services/apiClient.js           │
│ (Bearer token, timeout, JSON parsing, typed ApiError, 401)   │
└──────────────────────────────┬───────────────────────────────┘
                               │ JSON over HTTPS
                               ▼
┌──────────────────────────────────────────────────────────────┐
│ Express API                                                  │
│                                                              │
│ CORS → JSON → /api/health → /api/auth → /api/groups          │
│                                                              │
│ authenticate middleware                                      │
│   verifies the JWT and loads the current user                │
│                                                              │
│ Controllers                                                  │
│   validate input → enforce ownership → shape responses       │
│                                                              │
│ Mongoose models: User, Group, Expense                        │
└──────────────────────────────┬───────────────────────────────┘
                               │
                               ▼
                           MongoDB
```

### API hardening

The production API trusts exactly one proxy hop in front of it (Vercel's edge) so rate limiting sees the real client address. Every API response is sent with `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`. Authentication routes are limited to 30 requests per 15 minutes per client and return `429` with standard `RateLimit` headers once the budget is exhausted. The limiter is in-memory per serverless instance, so it raises the cost of casual brute force without acting as a globally consistent quota.

### Why the service layer exists

Components never call `fetch` directly. `client/src/services/apiClient.js` provides one request function that:

- attaches the stored Bearer token;
- applies a 12-second timeout;
- converts non-2xx responses, network failures, and malformed JSON into a typed `ApiError`;
- emits `splitease:unauthorized` and clears the token when an authenticated request returns `401`.

Task-specific services (`authApi`, `groupsApi`, `groupExpensesApi`) sit on top of it and return normalized UI data. `client/src/utils/apiMappers.js` converts MongoDB's `_id` fields into `id` fields at the network boundary, so components and balance utilities never depend on database document shapes.

### Why the UI has no router

The app has three primary screens: authentication, the group dashboard, and one selected group. They are rendered from session state rather than URL routes. The selected group id is stored in `sessionStorage`, so a refresh can reopen the same ledger. This keeps the project within the internship scope while still supporting browser refresh and direct state restoration.

## Authentication and JWT workflow

1. `POST /api/auth/register` validates the account, hashes the password with bcrypt (12 rounds), creates the user, and signs a seven-day JWT.
2. `POST /api/auth/login` loads the password hash explicitly, verifies it with `bcrypt.compare()`, and signs a new token. Bad credentials always receive the same generic `401` message.
3. The client stores the token under `splitease.auth.token` and sets the user in React state.
4. Every authenticated request sends `Authorization: Bearer <token>`.
5. On a fresh page load, the client calls `GET /api/auth/me`. A valid token restores the user; an invalid or expired token clears local state and returns to the login screen.
6. Any `401` from an authenticated request clears the token and dispatches an app-wide unauthorized event. The auth hook then returns the user to the login screen without a page reload.
7. Logout removes the token, clears the open group, and resets the app to the anonymous screen.

The token is signed with a server-only `JWT_SECRET` of at least 32 characters. The API refuses to start with a missing, short, or example secret. `MONGO_URI` and `JWT_SECRET` never reach the browser; only `VITE_*` variables are exposed by Vite.

## Data model

### User

| Field | Rules |
| --- | --- |
| `name` | Required, trimmed, 1–80 characters |
| `email` | Required, normalized to lowercase, valid shape, unique index, max 254 characters |
| `password` | Required, 8–72 characters, bcrypt hash, excluded from queries unless explicitly selected |
| timestamps | `createdAt`, `updatedAt` |
| `_id` | MongoDB ObjectId |

`toSafeObject()` is the only user shape returned by the API: `_id`, `name`, `email`, `createdAt`, and `updatedAt`. Password hashes are never serialized.

### Group

| Field | Rules |
| --- | --- |
| `name` | Required, trimmed, max 80 characters |
| `owner` | Required ObjectId reference to `User`, immutable |
| `members` | Array of 2–6 unique names; each trimmed and max 80 characters |
| timestamps | `createdAt`, `updatedAt` |
| index | `{ owner: 1, createdAt: -1 }` |

Member names are embedded in the group. There is no global people collection. In the client, a member's UI id is their canonical name because expenses store the member name in `paidBy`.

### Expense

| Field | Rules |
| --- | --- |
| `description` | Required, trimmed, internal whitespace collapsed, max 200 characters |
| `amount` | Required finite number, greater than zero, at most two decimal places |
| `paidBy` | Required canonical group member name |
| `group` | Required ObjectId reference to `Group`, immutable |
| `date` | Required date, defaults to now, optional ISO-8601 value on create/update |
| timestamps | `createdAt`, `updatedAt` |
| index | `{ group: 1, date: -1, createdAt: -1 }` |

Expense queries always combine the expense id with the verified group id. Group queries always combine the group id with the authenticated owner id. Missing, malformed, foreign-owned, and cross-group resources return `404`.

## API

Base URL: `/api`

| Method | Path | Purpose | Auth | Success |
| --- | --- | --- | --- | --- |
| `POST` | `/auth/register` | Create an account and return a JWT | Public | `201` |
| `POST` | `/auth/login` | Verify credentials and return a JWT | Public | `200` |
| `GET` | `/auth/me` | Return the authenticated user | Bearer | `200` |
| `GET` | `/groups` | List only the authenticated user's groups | Bearer | `200` |
| `POST` | `/groups` | Create a group owned by the authenticated user | Bearer | `201` |
| `DELETE` | `/groups/:id` | Delete an owned group and its expenses | Bearer | `200` |
| `GET` | `/groups/:id/expenses` | List one owned group's expenses, newest first | Bearer | `200` |
| `POST` | `/groups/:id/expenses` | Add an expense to an owned group | Bearer | `201` |
| `PUT` | `/groups/:id/expenses/:expenseId` | Replace an expense's editable fields | Bearer | `200` |
| `DELETE` | `/groups/:id/expenses/:expenseId` | Delete an expense from an owned group | Bearer | `200` |
| `GET` | `/health` | API and database status | Public | `200` / `503` |

### Request bodies

```json
// POST /api/auth/register
{
  "name": "Shashank",
  "email": "shashank@example.com",
  "password": "StrongPass123!"
}
```

```json
// POST /api/auth/login
{
  "email": "shashank@example.com",
  "password": "StrongPass123!"
}
```

```json
// POST /api/groups
{
  "name": "Goa Trip",
  "members": ["Shashank", "Riya", "Arjun"]
}
```

```json
// POST or PUT /api/groups/:id/expenses
{
  "description": "Beach shack dinner",
  "amount": 1200.5,
  "paidBy": "Riya",
  "date": "2026-12-02T19:30:00.000Z"
}
```

`paidBy` is matched case-insensitively against the group's member names and stored with the group's canonical spelling. A client-supplied `owner` on a group is ignored; the owner always comes from the JWT. `date` is optional on expense writes.

### Response shapes

```json
// Success
{
  "success": true,
  "message": "Expense created.",
  "data": {}
}
```

```json
// Validation error
{
  "success": false,
  "message": "Validation failed.",
  "errors": [
    { "field": "amount", "message": "Amount must be greater than 0." }
  ]
}
```

Common status codes:

- `400` — invalid body, invalid amount, empty description, unknown payer, invalid date.
- `401` — missing, malformed, invalid, or expired Bearer token; bad login credentials.
- `404` — missing, malformed, or foreign-owned group or expense.
- `409` — duplicate registration email.
- `403` — browser origin rejected by CORS.
- `500` — unexpected server error; internals are hidden from the response.

Delete-group response data:

```json
{
  "group": { "_id": "...", "name": "Goa Trip" },
  "deletedExpenseCount": 3
}
```

Group deletion is an application-level cascade: expenses are deleted first, then the group. It is not a MongoDB transaction. If the second write fails, retrying the group delete is safe; a concurrent create could still leave an orphaned expense. See the limitations below.

## Expense calculations

For a group of `n` current members:

```text
total expenditure = sum of all expense amounts
equal share       = total expenditure / n
member balance    = amount paid by member - equal share
```

- A **positive balance** means the member is owed money.
- A **negative balance** means the member owes money.
- A **zero balance** means the member is settled.

Money is converted to integer paise before arithmetic. If a total does not divide evenly, every member receives the base share and the first `remainder` members receive one extra paise. This keeps the balances summing to zero exactly.

### Example

Aman pays ₹900, Riya pays ₹300, and Karan pays ₹0. The group total is ₹1,200 and the equal share for three people is ₹400.

| Member | Paid | Equal share | Balance | Result |
| --- | ---: | ---: | ---: | --- |
| Aman | ₹900.00 | ₹400.00 | **+₹500.00** | Is owed |
| Riya | ₹300.00 | ₹400.00 | **−₹100.00** | Owes |
| Karan | ₹0.00 | ₹400.00 | **−₹400.00** | Owes |

Suggested settlement:

- Karan pays Aman ₹400.00
- Riya pays Aman ₹100.00

This example is covered by the balance unit tests.

## Project structure

```text
splitease-Shashank/
├── client/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   │   └── Icons.jsx
│   │   │   ├── AuthScreen.jsx
│   │   │   ├── DataState.jsx
│   │   │   ├── ExpenseForm.jsx
│   │   │   ├── ExpenseList.jsx
│   │   │   ├── ExpenseManager.jsx
│   │   │   ├── ExpenseSummary.jsx
│   │   │   ├── GroupCard.jsx
│   │   │   ├── GroupForm.jsx
│   │   │   ├── GroupPage.jsx
│   │   │   ├── GroupsPage.jsx
│   │   │   ├── Header.jsx
│   │   │   ├── MemberBalances.jsx
│   │   │   ├── Notice.jsx
│   │   │   └── SettlementPlan.jsx
│   │   ├── hooks/
│   │   │   ├── useAuth.js
│   │   │   ├── useGroupExpenses.js
│   │   │   └── useGroups.js
│   │   ├── services/
│   │   │   ├── apiClient.js
│   │   │   ├── apiError.js
│   │   │   ├── authApi.js
│   │   │   ├── authToken.js
│   │   │   ├── groupExpensesApi.js
│   │   │   └── groupsApi.js
│   │   ├── styles/
│   │   │   ├── base.css
│   │   │   ├── components.css
│   │   │   ├── index.css
│   │   │   ├── layout.css
│   │   │   ├── screens.css
│   │   │   └── tokens.css
│   │   ├── utils/
│   │   │   ├── apiMappers.js
│   │   │   ├── authUtils.js
│   │   │   ├── balanceUtils.js
│   │   │   ├── dateUtils.js
│   │   │   ├── expenseUtils.js
│   │   │   └── memberUtils.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── tests/
│   │   ├── apiMappers.test.js
│   │   ├── authUtils.test.js
│   │   ├── balanceUtils.test.js
│   │   ├── expenseUtils.test.js
│   │   └── memberUtils.test.js
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vercel.json
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js
│   │   │   └── env.js
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── expense.controller.js
│   │   │   └── group.controller.js
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js
│   │   │   ├── ensureDatabase.js
│   │   │   ├── errorHandler.js
│   │   │   └── notFound.js
│   │   ├── models/
│   │   │   ├── expense.model.js
│   │   │   ├── group.model.js
│   │   │   └── user.model.js
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── group.routes.js
│   │   │   └── health.routes.js
│   │   ├── services/
│   │   │   └── group.service.js
│   │   ├── utils/
│   │   │   ├── apiError.js
│   │   │   ├── jwt.js
│   │   │   └── objectId.js
│   │   ├── app.js
│   │   └── start.js
│   ├── postman/
│   │   ├── SplitEasy-Local.postman_environment.json
│   │   ├── SplitEasy-Week3-4.postman_collection.json
│   │   └── README.md
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── .editorconfig
├── .gitignore
└── README.md
```

Server responsibilities:

- `start.js` validates environment configuration, connects to MongoDB, starts Express, and handles graceful shutdown.
- `app.js` builds the middleware stack and mounts routes.
- `config/` loads server-only environment variables and owns the database connection.
- `routes/` maps URLs and methods to controllers.
- `controllers/` validates request input, enforces ownership, and builds responses.
- `models/` defines schemas, indexes, password hashing, and safe serialization.
- `services/` holds shared ownership rules.
- `middleware/` handles JWT authentication, request-time database readiness, 404s, and errors.
- `utils/` contains the API error type, JWT signing, and ObjectId validation.

## Installation

Requires Node.js `^20.19.0` or `>=22.12.0`.

```bash
git clone https://github.com/shashank03-dev/splitease-Shashank.git
cd splitease-Shashank

# Frontend
cd client
npm install
cp .env.example .env.local

# Backend
cd ../server
npm install
cp .env.example .env
```

Open `server/.env` and set a real `MONGO_URI` and a unique `JWT_SECRET`. Keep `PORT` and the client's `VITE_API_BASE_URL` on the same port.

Generate a secret with:

```bash
openssl rand -hex 48
```

### Environment variables

#### Client — `client/.env.local`

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Production: yes. Development has a `http://localhost:5000/api` fallback. | Full API base URL including `/api`, no trailing slash |

Only variables prefixed with `VITE_` are exposed to the browser.

#### Server — `server/.env`

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB connection string including a database name |
| `JWT_SECRET` | Yes | Signing secret, at least 32 characters; never commit it |
| `PORT` | No | API port, default `5000` |
| `NODE_ENV` | No | `development`, `production`, or `test` |
| `CLIENT_ORIGIN` | No | Comma-separated allowed browser origins, default `http://localhost:5173` |

Example:

```dotenv
# client/.env.local
VITE_API_BASE_URL=http://localhost:5001/api
```

```dotenv
# server/.env
PORT=5001
CLIENT_ORIGIN=http://localhost:5173
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/splitease
JWT_SECRET=<your-generated-secret-at-least-32-characters>
```

Never commit `server/.env` or `client/.env.local`. Only `.env.example` files are tracked. The API refuses to start if the JWT secret is missing, short, or still the example placeholder.

### MongoDB Atlas setup

1. Create a free cluster.
2. Create a database user under **Database Access**.
3. Add your current IP under **Network Access**.
4. Copy the driver connection string and add a database name.
5. URL-encode special characters in the password, for example `@` becomes `%40`.
6. Put the connection string in `server/.env` as `MONGO_URI`.

## Local development

Run the API and client in separate terminals.

**Terminal 1 — server:**

```bash
cd server
npm run dev
```

The API listens on `http://localhost:5000` by default. Health check: `GET http://localhost:5000/api/health`.

**Terminal 2 — client:**

```bash
cd client
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173`.

### macOS port note

AirPlay Receiver often uses port 5000. If the server fails with `EADDRINUSE`:

1. Set `PORT=5001` in `server/.env`.
2. Set `VITE_API_BASE_URL=http://localhost:5001/api` in `client/.env.local`.
3. Restart both processes.

### Available commands

| Directory | Command | Purpose |
| --- | --- | --- |
| `client/` | `npm run dev` | Start Vite with hot reload |
| `client/` | `npm run build` | Production build in `dist/` |
| `client/` | `npm run preview` | Preview the production build |
| `client/` | `npm run lint` | Lint JavaScript and JSX |
| `client/` | `npm test` | Run unit tests |
| `client/` | `npm run check` | Lint, test, and build |
| `server/` | `npm run dev` | Start the API with `node --watch` |
| `server/` | `npm start` | Start the API without file watching |

## Testing

### Client unit tests

```bash
cd client
npm test
```

The tests cover:

- balance and settlement arithmetic, including remainder paise;
- expense validation and formatting;
- group/member validation;
- account and login validation;
- API-to-UI mappers.

### Client quality checks

```bash
cd client
npm run lint
npm run build
```

### API and security checks

The [Postman collection](server/postman/README.md) covers 33 requests across registration, login, group validation, two-user ownership isolation, group-scoped expense CRUD, malformed ids, missing/invalid tokens, and cascading deletion.

```bash
cd server
npx newman run postman/SplitEasy-Week3-4.postman_collection.json \
  --env-var baseUrl=http://localhost:5000/api
```

The collection registers fresh timestamped users each run and deletes their groups. It leaves the test user accounts in the database because there is no delete-user endpoint.

### Manual browser checklist

1. Register Account A and create a group.
2. Add expenses paid by different members.
3. Confirm the total, equal share, member balances, and settlement plan.
4. Edit an expense and confirm the calculations update.
5. Delete an expense and refresh the page; the open group and remaining data should persist.
6. Log out, register Account B, and confirm B sees an empty dashboard and cannot see A's group.
7. Log back in as A and confirm A cannot see B's group.
8. Replace `splitease.auth.token` in DevTools with an invalid value and refresh; the app should return to login and clear the token.
9. Check mobile and desktop widths for horizontal overflow, readable form controls, and working dialogs.

## Deployment

Both applications are deployed on Vercel from the `main` branch of this repository.

| Application | Production URL | Vercel project | Root directory |
| --- | --- | --- | --- |
| Client | [splitease-shashank.vercel.app](https://splitease-shashank.vercel.app) | `splitease-shashank` | `client` |
| API | [splitease-api-hazel.vercel.app/api](https://splitease-api-hazel.vercel.app/api) | `splitease-api` | `server` |

Production health check: [splitease-api-hazel.vercel.app/api/health](https://splitease-api-hazel.vercel.app/api/health).

### Client on Vercel

- Framework preset: Vite.
- Build command: `npm run build`.
- Output directory: `dist`.
- Production and preview environment variable: `VITE_API_BASE_URL=https://splitease-api-hazel.vercel.app/api`.
- `client/vercel.json` adds a Content-Security-Policy, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy` to HTML responses, plus one-year immutable caching for hashed assets under `/assets`.

Vite embeds environment variables at build time, so redeploy after changing `VITE_API_BASE_URL`.

### API on Vercel

- Framework preset: Express.
- Root directory: `server`.
- Node.js: 26.x.
- Production environment variables: `MONGO_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN`.

`CLIENT_ORIGIN` is a comma-separated allowlist. Production contains the client's stable origins:

```dotenv
CLIENT_ORIGIN=https://splitease-shashank.vercel.app,https://splitease-shashank-git-main-shashank03-devs-projects.vercel.app
```

The API connects to MongoDB lazily through `ensureDatabase`, so a cold serverless start opens one pooled connection and reuses it for later requests. The health endpoint reports whether the database is connected.

CORS allows requests without an `Origin` header, such as curl and server-to-server calls. Browser origins must match `CLIENT_ORIGIN`; an unlisted origin receives `403`.

## Security and privacy

- Group ownership comes only from the verified JWT; the API ignores a client-supplied owner.
- Every group and expense lookup is owner-scoped.
- Foreign-owned resources return `404`, not `403`, to avoid existence leaks.
- Passwords use bcrypt with 12 rounds and are excluded from queries and responses by default.
- JWTs are signed and verified server-side and expire after seven days.
- Duplicate emails receive `409`; bad login credentials receive one generic `401`.
- A global `401` handler clears the browser token and ends the session without a reload.
- No database credential or signing secret is sent to the browser.
- No secrets or real environment files are tracked by Git.
- `/api/auth` is limited to 30 requests per 15 minutes per client and returns `429` with `RateLimit` headers after that.
- API responses are non-cacheable and carry `nosniff`, `DENY`, and `no-referrer` headers; the client deployment enforces a Content-Security-Policy.
- In production the API trusts one reverse-proxy hop so it can see the client address without trusting arbitrary forwarded headers.

## Known limitations

- Splits are always equal across current members. There are no custom shares, recurring expenses, settlement history, or “mark as paid” actions.
- Member names are fixed at group creation. There is no edit-member endpoint; changing the lineup requires a new group.
- Group deletion is an application-level cascade, not a transaction. A concurrent expense create could leave an orphaned expense.
- There are no refresh tokens, token revocation, password reset, or email verification. A stolen JWT remains valid until its seven-day expiry, and the auth rate limiter is in-memory per serverless instance rather than a globally consistent quota.
- The JWT is stored in `localStorage`, which is convenient for refresh restoration but accessible to JavaScript if the app has an XSS vulnerability.
- No optimistic concurrency control: a refresh or later write can overwrite a concurrent edit.
- There is no offline queue; failed writes are rejected and shown to the user.
- The client has no URL router. Navigation, refresh restoration, and the selected group rely on React state and `sessionStorage`.
- The API has no automated test suite checked into the repository; the Postman collection is the reproducible endpoint test, while unit tests cover client utilities.
- The existing database may contain legacy `people` data or old indexes from earlier weeks. They are not read by the current API.

## Acknowledgement

Built for the CodGen MERN Full Stack internship.
