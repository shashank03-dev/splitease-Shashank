# SplitEasy deployment runbook

Production layout:

- **API:** Render Web Service, root directory `server`, health check `/api/health`.
- **Client:** Vercel project, root directory `client`, static Vite build.
- **Database:** MongoDB Atlas.

The repository contains `render.yaml`, so Render can create the API service as a Blueprint. The client still needs a Vercel project linked to this repository (or a local `vercel --prod` deployment).

Do not write real secrets into any tracked file. `MONGO_URI`, `JWT_SECRET`, and dashboard tokens belong only in the Render/Vercel environment settings or an ignored local `.env`.

## Current deployment

Deployed and verified on 11 December 2026:

- **Client:** <https://splitease-shashank.vercel.app>
- **API:** <https://splitease-api-jp8i.onrender.com/api>
- **Health check:** <https://splitease-api-jp8i.onrender.com/api/health>

The Render service is `splitease-api` (`srv-dcdpfi56e07s739uivvg`) and serves the `main` branch from the `server` directory.

## 1. Prepare MongoDB Atlas

1. Create a cluster (the free tier is enough).
2. Create a database user with read/write access to the `splitease` database.
3. Under **Network Access**, allow the Render service to connect. For a quick demo, `0.0.0.0/0` works; for a stricter setup, allow Render's published outbound addresses.
4. Copy the driver connection string, add the database name, and URL-encode special characters in the password (`@` → `%40`, `#` → `%23`).
5. Keep the result for the Render `MONGO_URI` variable.

## 2. Deploy the API on Render

### Blueprint path (recommended)

1. Push the repository to GitHub. The Blueprint reads `render.yaml` from the default branch.
2. In the Render Dashboard, choose **New → Blueprint**.
3. Select the repository and apply the plan. Render creates one free web service named `splitease-api`.
4. Fill in the three `sync: false` variables:
   - `MONGO_URI` — the Atlas connection string.
   - `JWT_SECRET` — generate with `openssl rand -hex 48`; at least 32 characters.
   - `CLIENT_URL` — the exact Vercel production origin, for example `https://splitease-shashank.vercel.app`. No trailing slash.
5. Deploy and wait for the health check to pass.

The Blueprint sets `NODE_ENV=production`, `NODE_VERSION=22.12.0`, `rootDir: server`, `buildCommand: npm install`, `startCommand: npm start`, and `healthCheckPath: /api/health`. Render supplies `PORT`; the server reads it and binds to all interfaces.

Validate the Blueprint locally before committing:

```bash
render blueprints validate render.yaml
```

### Manual service path

If the Blueprint is not used, create a **Web Service** with:

| Setting | Value |
| --- | --- |
| Repository | this repository |
| Root directory | `server` |
| Runtime | Node |
| Build command | `npm install` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| Plan | Free (demo) |

Add the same environment variables. Do not set `PORT`.

### Render CLI alternative

The Render CLI can create the service without the dashboard:

```bash
render services create \
  --name splitease-api \
  --type web_service \
  --repo https://github.com/shashank03-dev/splitease-Shashank \
  --branch main \
  --runtime node \
  --root-directory server \
  --build-command "npm install" \
  --start-command "npm start" \
  --health-check-path /api/health \
  --plan free \
  --env-var NODE_ENV=production \
  --env-var NODE_VERSION=22.12.0 \
  --env-var MONGO_URI="<atlas-uri>" \
  --env-var JWT_SECRET="<generated-secret>" \
  --env-var CLIENT_URL="https://<vercel-project>.vercel.app" \
  --confirm \
  --output json
```

Use the CLI only after the repository has been pushed, otherwise Render deploys an older commit.

## 3. Deploy the client on Vercel

1. Import the repository into Vercel.
2. Set **Root Directory** to `client`.
3. Framework preset: Vite.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Add the production environment variable:

   ```dotenv
   VITE_API_URL=https://<your-render-service>.onrender.com/api
   ```

7. Deploy.

Vite embeds `VITE_API_URL` at build time. Changing it requires a new deployment, not just a restart.

### CSP

`client/vercel.json` sends a Content-Security-Policy. Its `connect-src` is pinned to the current API host:

```json
"connect-src 'self' https://splitease-api-jp8i.onrender.com"
```

If the API moves to another host, update `connect-src` to that exact origin. If a custom API domain is used, add that exact origin instead. The server's CORS allowlist and the browser's CSP are independent: both must permit the request.

## 4. Verify the deployment

Run these checks before calling the release complete.

```bash
# 1. Health and database status: expect 200 and database: "connected".
curl -i https://<your-render-service>.onrender.com/api/health

# 2. CORS preflight from the deployed client origin: expect 204 and
#    Access-Control-Allow-Origin matching the origin.
curl -i -X OPTIONS https://<your-render-service>.onrender.com/api/auth/login \
  -H "Origin: https://<your-vercel-project>.vercel.app" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type"

# 3. Unauthenticated group request: expect 401.
curl -i https://<your-render-service>.onrender.com/api/groups

# 4. A disallowed origin: expect 403.
curl -i -X OPTIONS https://<your-render-service>.onrender.com/api/auth/login \
  -H "Origin: https://evil.example" \
  -H "Access-Control-Request-Method: POST"
```

Then complete the browser flow:

1. Open the Vercel URL in a private window.
2. Register a fresh account.
3. Create a group with three members.
4. Add two expenses paid by different members.
5. Open **Settle Up** and confirm the API request succeeds and the payment plan matches the ledger.
6. Edit an expense and confirm the plan recalculates.
7. Log out and log back in; confirm the session restores and the group is still private.

A release is verified only when all four curl checks and the browser flow pass against the live URLs.

## 5. Record the live URLs

After verification, update the **Live URLs** table in `README.md` with the tested addresses. Do not publish a URL that has not been opened successfully. The current addresses are recorded in [Current deployment](#current-deployment); repeat this step whenever the deployment target changes.

## Redeploying

- **Render:** push to the connected branch, or run `render deploys create <service-id>`.
- **Vercel:** push to the connected branch, or run `vercel --prod` from `client/` with the CLI linked to the project.
- **Both:** redeploy the client after changing `VITE_API_URL` or the CSP. Redeploy the API after changing CORS or server code.

## Rollback

- **Render:** open the service's deploy history and redeploy the last healthy commit.
- **Vercel:** promote the previous deployment from the project's deployment list.
- **Database:** schema changes are additive in this project; there are no migrations to reverse. If test data must be removed, delete the groups through the UI/API.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Render build fails | Node version, `server/package-lock.json`, and the root directory (`server`) |
| Health check returns `503` | Atlas network access, database user permissions, and the database name in `MONGO_URI` |
| API exits on boot with `CLIENT_URL is missing` | Set `CLIENT_URL` to the exact Vercel origin; production refuses to fall back to localhost |
| Browser CORS error | `CLIENT_URL` must match the page origin exactly, including scheme and no trailing slash |
| Browser CSP error | Update `connect-src` in `client/vercel.json` and redeploy the client |
| First request after idle times out | Render free instance is waking; open `/api/health` and retry |
| Vercel page loads but API calls go to localhost | `VITE_API_URL` was missing at build time; set it and redeploy |
| `401` after redeploy | The old token may be invalid; log out and log in again |
