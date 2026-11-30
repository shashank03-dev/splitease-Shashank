# SplitEasy

A shared expense manager for friends, flatmates, and travel groups. Built for the **CodGen MERN Full Stack internship**.

- **Repository:** [github.com/shashank03-dev/splitease-Shashank](https://github.com/shashank03-dev/splitease-Shashank)
- **Live application:** [splitease-shashank.vercel.app](https://splitease-shashank.vercel.app)

## Overview

SplitEasy replaces manual shared-expense arithmetic with a focused workflow. A group of 2–6 people can add themselves, log who paid for what, see each person's equal share and net balance, delete mistakes, and follow a clear “Who pays whom” settlement plan.

The Week 1 React interface was connected to the Week 2 Express and MongoDB API, which stored one global list of people and one global list of expenses. Week 3 introduced user accounts, and Week 4 replaced that shared model with user-owned groups and group-scoped expenses. The Person model and the `/api/people` and global `/api/expenses` routes have been removed, so the current React client will show API errors until the Day 5 frontend migration wires it to the group endpoints.

Registration and login issue a seven-day JWT, passwords are stored as bcrypt hashes, and every group and expense route is protected by reusable JWT middleware. A group belongs to exactly one authenticated user, stores two to six member names, and owns all of its expenses. Another user's group always returns `404`, never `403`, so the API does not reveal that it exists.

If the API is unavailable, the existing interface stays mounted and shows an actionable error with a retry action. Loading states are shown while requests are in flight.

## Problem statement

Splitting shared costs in a small group is easy to get wrong. People usually track expenses in chat, a notes app, or memory, which makes it difficult to answer basic questions:

- How much has the group spent in total?
- What is each person's equal share?
- Who overpaid, who still owes money, and by how much?
- What is the shortest clear set of payments that settles everyone?

SplitEasy solves those problems with an equal-share model, exact currency arithmetic, visible balances, and a suggested payment plan.

## Implemented features

### Authentication

- Register with name, email, and password through `POST /api/auth/register`
- Normalize emails to lowercase and enforce a unique email index
- Hash passwords with bcryptjs before they reach MongoDB; plain passwords are never stored
- Log in with `POST /api/auth/login` and verify the password with `bcrypt.compare()`
- Issue a signed JWT that expires after seven days
- Protect `GET /api/auth/me` with reusable Bearer-token middleware
- Return only `_id`, name, email, and timestamps; password hashes are never serialized
- Reject duplicate emails with `409` and use one generic `401` message for bad login credentials

### Group management (backend)

- Create, list and delete groups through authenticated `/api/groups` routes
- Store the owner exclusively from the verified JWT; a frontend `owner` field is ignored
- Store two to six member names inside each group
- Reject empty or overlong group names, out-of-range member counts, duplicate member names, and invalid member values
- List only the authenticated user's groups
- Delete a group's expenses before deleting the group
- Return `404` for malformed ids, missing groups, and groups owned by another account

### Expense management (backend)

- Every expense belongs to exactly one group through a required immutable `group` reference
- Create, list, update and delete expenses through `/api/groups/:id/expenses`
- Require `paidBy` to match one of that group's member names
- Reject empty descriptions, non-positive or invalid amounts, invalid dates, and unknown payers
- List expenses newest first
- Scope every expense query to an owner-verified group
- The Week 1 React expense screens still call the removed Week 2 routes until the Day 5 migration

### Split summary and balances

- Total spent, equal share, and group size
- Paid amount and equal share for every person
- Positive, negative, and settled balances with `+`, `−`, and `=` markers, so meaning does not depend on color alone
- Exact INR formatting using `Intl.NumberFormat`

### Who pays whom

- Converts balances into a short list of suggested payments
- Shows one animated, hand-drawn arrow per payment
- Handles one debtor paying several people or several debtors paying one person
- Shows an “Everyone is settled up” state when no transfer is needed
- Draws arrows when the section scrolls into view and respects reduced-motion preferences

### Week 2 API-backed UI (pending Day 5 migration)

- `VITE_API_BASE_URL` configures the API origin for each Vite environment
- A reusable service layer centralizes URLs, JSON headers, timeouts, response parsing, and API errors
- The legacy UI calls `GET /api/people` and `GET /api/expenses`, which were removed in Week 4
- `POST /api/people`, `POST /api/expenses`, and `DELETE /api/expenses/:id` are likewise removed and must be replaced with authenticated group calls
- Successful writes refreshed the visible collection from the API in Week 2
- Inline loading states replace empty states while data is being fetched
- A page-level error banner and in-card retry actions explain API or network failures
- Unsuccessful requests become typed `ApiError` values instead of uncaught exceptions
- `MONGO_URI` exists only in `server/.env`; it is never referenced by the client

### Responsive and accessible UI

- Tested layouts from 320 px mobile through tablet and desktop
- Semantic headings, real labels, visible focus rings, and a skip link
- Inline field errors connected with `aria-invalid` and `aria-describedby`
- Live regions for changing counts, totals, loading, errors, and action feedback
- Decorative icons and arrows hidden from assistive technology
- Screen-reader sentences for every suggested payment
- Reduced-motion support

## Technology stack

| Area | Technology |
| --- | --- |
| UI | React 19 |
| Build tool | Vite 8 |
| Language | JavaScript (ES modules), JSX |
| Styling | CSS custom properties, Grid, Flexbox, media queries |
| Persistence | MongoDB Atlas through the Express API |
| Money formatting | `Intl.NumberFormat` (`en-IN`, INR) |
| Linting | ESLint 10 with React Hooks and React Refresh plugins |
| Testing | Node's built-in test runner |
| Fonts | Instrument Serif via `@fontsource` |
| API | Node.js, Express 5 |
| Database | MongoDB Atlas with Mongoose 9 |
| Authentication | bcryptjs, jsonwebtoken (HS256, 7-day access tokens) |
| Backend config | dotenv, CORS |
| Frontend config | Vite environment variables (`VITE_*` only) |
| Deployment target | Vercel (Vite preset) for the client; the API is deployed separately |

## Integration architecture

> **Week 4 status:** the backend is now group-based and JWT-protected. The React client still contains the Week 2 people/global-expense flow and receives `404` from the removed routes until the Day 5 migration. The client-specific sections below are retained as a record of that flow.

```text
React components and hooks (Week 2 client, pending Day 5 migration)
      │
      ▼
Express API with reusable JWT authentication middleware
      │
      ▼
Group routes/controllers + group-scoped expense routes
      │  ownership checks, validation, 404 isolation
      ▼
Mongoose models: User, Group, Expense
      │
      ▼
MongoDB Atlas
```

### Why the service layer exists

Components should not know HTTP method names, JSON headers, or error response shapes. On the client, `client/src/services/apiClient.js` provides one `apiRequest` function. The legacy `peopleApi.js` and `expensesApi.js` expose task-focused functions:

```js
fetchPeople()
createPerson(name)
deletePerson(id)
fetchExpenses()
createExpense({ description, amount, paidBy })
deleteExpense(id)
```

These functions are part of the Week 2 UI and must be replaced during the Day 5 migration with authenticated group and group-expense calls. Every request already returns normalized data or throws an `ApiError` with a user-readable message and optional field details. Network failures, timeouts, non-2xx responses, malformed JSON, and `success: false` payloads all take the same path, so no failed request can crash React.

### Why the data is mapped

The legacy Week 2 API returned MongoDB documents with `_id` and `paidBy`. The existing Week 1 components and balance utilities use `id` and `payerId`. `client/src/utils/apiMappers.js` performs that translation once at the network boundary:

- `person._id` → `person.id`
- `expense._id` → `expense.id`
- `expense.paidBy` → `expense.payerId`
- payer names are joined from the current people list for display, never stored as a duplicate copy

This preserves all Week 1 calculations while ensuring every id used by the UI is the actual MongoDB id. The Week 4 backend now returns `paidBy` as a member name and `group` as a group id, so the Day 5 mapper must be updated alongside the API calls.

### Async flow and `useEffect`

Each data hook fetches its collection in a mount effect. The effect uses an `AbortController` so an unmount or React StrictMode's development remount cancels the first request instead of applying a stale response. State is updated only after the promise settles:

1. Initial state is `isLoading: true`.
2. The legacy `useEffect` starts `GET /api/people` and `GET /api/expenses`.
3. On success, the normalized arrays are stored and `hasLoaded` becomes true.
4. On failure, a readable message is stored and `isLoading` becomes false.
5. Mutations call the API, update state from the server response, then re-fetch the collection.

Loading and error state live in the hooks, so `GroupManager` and `ExpenseManager` stay presentational. This also avoids separate, conflicting copies of people or expenses in components.

## Expense calculation

For a group with `n` people:

```text
equal share = total expenditure / n
member balance = amount paid by member - equal share
```

- A **positive balance** means the member is owed money.
- A **negative balance** means the member owes money.
- A **zero balance** means the member is settled.

All arithmetic is performed in integer paise instead of floating-point rupees. When a total cannot be divided evenly, the base share is rounded down and the remaining paise are assigned to the first members, keeping the sum of balances at exactly zero. This logic is unchanged from Week 1 and is covered by unit tests.

### Official example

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

## API endpoints

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account and return a JWT | Public |
| `POST` | `/api/auth/login` | Verify credentials and return a JWT | Public |
| `GET` | `/api/auth/me` | Return the authenticated user | Bearer |
| `GET` | `/api/groups` | List only the authenticated user's groups | Bearer |
| `POST` | `/api/groups` | Create a group owned by the authenticated user | Bearer |
| `DELETE` | `/api/groups/:id` | Delete an owned group and all of its expenses | Bearer |
| `GET` | `/api/groups/:id/expenses` | List one owned group's expenses, newest first | Bearer |
| `POST` | `/api/groups/:id/expenses` | Add an expense to an owned group | Bearer |
| `PUT` | `/api/groups/:id/expenses/:expenseId` | Update an expense inside an owned group | Bearer |
| `DELETE` | `/api/groups/:id/expenses/:expenseId` | Delete an expense inside an owned group | Bearer |
| `GET` | `/api/health` | API and database status | Public |

Registration accepts `name`, `email`, and `password`. Login accepts `email` and `password`. Both return `data.token` and `data.user`; `GET /api/auth/me` returns `data.user`. The safe user shape is `_id`, `name`, `email`, `createdAt`, and `updatedAt` — never `password`.

`POST /api/groups` accepts `name` and `members` only. `members` must be an array of two to six unique names. The API ignores any `owner` value in the body and sets the owner from the verified JWT subject. `GET /api/groups` filters by that same owner id.

Group expense routes accept `description`, `amount`, and `paidBy`, plus an optional ISO-8601 `date` on create/update. `paidBy` must match one of the group's member names; matching is case-insensitive and the stored spelling is canonicalised to the member name. Every lookup combines the group id with the authenticated owner id, and every expense lookup also combines the expense id with the verified group id. Missing, malformed, foreign-owned, and cross-group resources all return `404`.

Deleting a group first runs `Expense.deleteMany({ group: group._id })`, then deletes the group, so the cascade is application-level rather than a MongoDB transaction. The Postman collection in `server/postman/` exercises all of these routes and the isolation rules.

## Project structure

```text
splitease-Shashank/
├── client/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   │   ├── HandNote.jsx
│   │   │   │   └── Icons.jsx
│   │   │   ├── DataState.jsx
│   │   │   ├── ExpenseForm.jsx
│   │   │   ├── ExpenseList.jsx
│   │   │   ├── ExpenseManager.jsx
│   │   │   ├── ExpenseSummary.jsx
│   │   │   ├── GroupManager.jsx
│   │   │   ├── Header.jsx
│   │   │   ├── MemberBalances.jsx
│   │   │   ├── MemberForm.jsx
│   │   │   ├── MemberList.jsx
│   │   │   ├── Notice.jsx
│   │   │   └── SettlementPlan.jsx
│   │   ├── hooks/
│   │   │   ├── useExpenses.js
│   │   │   └── usePeople.js
│   │   ├── services/
│   │   │   ├── apiClient.js
│   │   │   ├── expensesApi.js
│   │   │   └── peopleApi.js
│   │   ├── styles/
│   │   │   ├── base.css
│   │   │   ├── components.css
│   │   │   ├── index.css
│   │   │   ├── layout.css
│   │   │   └── tokens.css
│   │   ├── utils/
│   │   │   ├── apiMappers.js
│   │   │   ├── balanceUtils.js
│   │   │   ├── expenseUtils.js
│   │   │   └── memberUtils.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── tests/
│   │   ├── apiMappers.test.js
│   │   ├── balanceUtils.test.js
│   │   ├── expenseUtils.test.js
│   │   └── memberUtils.test.js
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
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

The server separates concerns so it can grow without becoming one large file:

- `start.js` validates configuration, connects to MongoDB, then listens.
- `app.js` builds the Express application and middleware order.
- `config/` loads server-only environment variables and owns the Mongoose connection.
- `routes/` maps each URL and method to a controller.
- `controllers/` validates request input and builds responses.
- `models/` defines Mongoose schemas and database-level rules, including password hashing.
- `services/` holds shared ownership rules such as loading a group only when it belongs to the authenticated user.
- `middleware/` contains shared authentication, 404 and error handling.
- `utils/` contains small shared helpers such as the API error type and JWT signing.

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

Open `server/.env` and set `MONGO_URI` to your own MongoDB Atlas connection string. Set `PORT`, `CLIENT_ORIGIN`, and a unique `JWT_SECRET`, then make sure `client/.env.local` points at the same API port:

```bash
# Generate a JWT secret once and keep it out of Git.
openssl rand -hex 48
```

```dotenv
# client/.env.local
VITE_API_BASE_URL=http://localhost:5000/api
```

```dotenv
# server/.env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
MONGO_URI=mongodb+srv://...
JWT_SECRET=your-generated-secret-at-least-32-characters
```

Never commit either `.env` file. Only `VITE_*` values are exposed to the browser; `MONGO_URI` and `JWT_SECRET` stay in `server/`. The API refuses to start if `JWT_SECRET` is missing, still the example placeholder, or shorter than 32 characters.

## Local development

Run the client and server in two separate terminals.

**Terminal 1 - backend (`server/`):**

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the API and restart on changes (`node --watch`) |
| `npm start` | Start the API without file watching |

The API listens on `http://localhost:5000` by default. The health check is `GET http://localhost:5000/api/health`.

**Terminal 2 - frontend (`client/`):**

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint all JavaScript and JSX with ESLint |
| `npm test` | Run unit tests with Node's test runner |
| `npm run check` | Run lint, tests, and the production build |

Start at the URL printed by Vite, normally `http://localhost:5173`.

> **macOS note:** AirPlay Receiver often occupies port 5000. If startup fails with `EADDRINUSE`, set `PORT=5001` in `server/.env` and update `VITE_API_BASE_URL` in `client/.env.local` to `http://localhost:5001/api`.

## Manual integration check

Backend (Week 4):

1. Start the API with `cd server && npm run dev`.
2. Import `server/postman/SplitEasy-Week3-4.postman_collection.json` into Postman, or run it with `npx newman run server/postman/SplitEasy-Week3-4.postman_collection.json --env-var baseUrl=http://localhost:5000/api`.
3. Run the whole collection in order. It registers User A and User B, creates Goa Trip and College Trip, and exercises group validation, ownership isolation, expense validation, cross-user access and cascading deletion.
4. Confirm 33 requests and 75 assertions pass.
5. Confirm User A's group list contains only Goa Trip and User B's contains only College Trip.
6. Confirm requests without a token return `401`, malformed ids return `404`, and every attempt to read or mutate the other user's group or expense returns `404`.
7. Confirm deleting each group reports `deletedExpenseCount: 1`, and query MongoDB afterwards: `db.groups.countDocuments()` and `db.expenses.countDocuments()` should both be `0`.
8. The collection leaves its two timestamped test users in `users`. Remove those accounts manually if you do not want them.

The React client is intentionally not part of this check yet. It still calls `/api/people` and `/api/expenses`, which were removed on Day 4, so the UI will show API errors until the Day 5 frontend migration is complete.

## Environment variables

### Frontend (`client/.env.local`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Yes for production; development has a local fallback | Full API base URL including `/api` |

### Backend (`server/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB Atlas connection string, including the database name |
| `JWT_SECRET` | Yes | Secret used to sign and verify access tokens; at least 32 characters, never commit it |
| `PORT` | No | HTTP port, default `5000` |
| `NODE_ENV` | No | `development`, `production`, or `test` |
| `CLIENT_ORIGIN` | No | Comma-separated browser origins allowed by CORS, default `http://localhost:5173` |

To connect Atlas:

1. Create a free cluster in MongoDB Atlas.
2. Create a database user under **Database Access**.
3. Add your current IP under **Network Access**.
4. Copy the driver connection string, add a database name such as `splitease`, and put it in `server/.env` as `MONGO_URI`.
5. URL-encode special characters in the password (for example, `@` becomes `%40`).

The health endpoint returns `200` with `database: "connected"`, or `503` with `database: "disconnected"` if the API is up but the database is not connected.

## CORS and deployment

CORS is configured on the server from `CLIENT_ORIGIN`. Requests without an `Origin` header (curl, Postman, server-to-server) are allowed; browser origins must be in the comma-separated list. The API replies with `403` for an unlisted origin.

The frontend is ready for Vercel's Vite preset. Because the app now lives in `client/`, set the Vercel project's **Root Directory** to `client`:

1. Import the GitHub repository into Vercel.
2. Set **Root Directory** to `client`.
3. Keep the framework preset as **Vite**.
4. Use `npm run build` as the build command.
5. Use `dist` as the output directory.
6. Add `VITE_API_BASE_URL=https://your-api-host.example.com/api` for Production, Preview, and Development.
7. Deploy `server/` separately, set `MONGO_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN` there, and add the deployed frontend origin to `CLIENT_ORIGIN`.

No database or JWT secret is ever sent to the browser.

## Data and privacy

- Groups, member names, and expenses are stored in MongoDB through the authenticated API, not in `localStorage`.
- A group is queryable only through its owner id from the verified JWT. Group and expense ids alone are never sufficient to read or change data.
- Passwords are stored only as bcrypt hashes and are excluded from queries by default. JWTs are signed with a server-only secret and expire after seven days.
- Week 1 `localStorage` snapshots are not imported automatically.
- The data is not encrypted at the application layer beyond MongoDB Atlas's transport and storage protections.

## Scope and limitations

- Splitting is always equal across the current group members.
- No custom shares, recurring expenses, settlement history, or “mark as paid” action.
- No frontend authentication screens yet; registration, login, groups, and group expenses are backend/Postman only. The React client still calls the removed Week 2 routes.
- Group deletion cascades with `Expense.deleteMany()` followed by the group delete, not a MongoDB transaction. A failure between the two writes can leave an empty group, and a concurrent expense create can leave an orphaned expense. Retrying the group delete is safe.
- Member names are editable only by replacing the group; there are no member update routes yet. Renaming a member would also require migrating that group's `paidBy` values.
- No refresh tokens, logout/revocation list, password reset, email verification, or rate limiting yet. A stolen token remains valid until its seven-day expiry.
- No optimistic concurrency: a refresh can overwrite a concurrent edit with the latest server response.
- If the API is unreachable, reads show an error state and writes are rejected; there is no offline queue.
- The edit-expense UI is not implemented even though the group-scoped `PUT` route exists.
- The empty Week 2 `people` collection and stale `expenses.paidBy_1` / `expenses.date_-1_createdAt_-1` indexes still exist in the current database. They are harmless and were left in place because Day 4 data changes require approval; they can be dropped in a later cleanup.
- Week 1 localStorage data must be re-entered; there is no migration endpoint.
