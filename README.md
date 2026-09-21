# AI Capsule

A private library for saving and managing useful AI prompts. Built for CSE3CWA Assignment 3
(Cloud-Deployed AI Prompt Manager).

## Deployed URL

- **Public URL:** _fill in after deploying to Render, e.g. `https://ai-capsule.onrender.com`_
- **Cloud platform:** Render (free web service)

## Stack

- **Frontend:** React 19 + Vite
- **Backend:** Node.js + Express (ES modules)
- **Auth:** GitHub OAuth → Express signs its own application JWT
- **Storage:** SQLite (`better-sqlite3`)

The frontend and backend are served from the **same Express app and public URL** in production
(`server/index.js` serves the built `client/dist` folder), so there is no cross-origin/CORS
configuration to manage.

## Project layout

```
ai-capsule/
  server/
    index.js          Express app, OAuth routes, static file serving
    auth.js            GitHub OAuth exchange + JWT sign/verify middleware
    db.js              SQLite connection + schema
    routes/capsules.js CRUD routes for /api/capsules
  client/              React app (Vite)
    src/
      App.jsx           Renders Landing or Dashboard based on the URL path
      pages/            Landing.jsx, Dashboard.jsx
      api/capsulesApi.js  The only file that calls the backend API
```

## Install & run locally

Requires Node.js 20+.

```bash
npm install
```

This installs server dependencies and, via `postinstall`, the client dependencies too.

Copy the env template and fill in real values (see **Environment variables** below):

```bash
cp .env.example .env
```

Run the backend and frontend in two terminals:

```bash
# Terminal 1 - Express API on http://localhost:4000
npm run dev

# Terminal 2 - React dev server on http://localhost:5173 (proxies /api, /login, /auth to :4000)
npm --prefix client run dev
```

Open `http://localhost:5173`.

For a production-style run (single server, built client):

```bash
npm run build
NODE_ENV=production npm start
```

Open `http://localhost:4000`.

## API routes

| Route | Access | Purpose |
|---|---|---|
| `GET /` | Public | Landing page (React) |
| `GET /login` | Public | Redirects to GitHub OAuth |
| `GET /dashboard` | Protected | React dashboard; redirects to `/` if `/api/me` returns 401 |
| `GET /api/health` | Public | `{ "status": "ok" }` |
| `GET /api/capsules` | Protected | List the authenticated user's capsules |
| `POST /api/capsules` | Protected | Create a capsule |
| `PUT /api/capsules/:id` | Protected | Update a capsule you own |
| `DELETE /api/capsules/:id` | Protected | Delete a capsule you own |
| `GET /auth/github/callback` | Public | OAuth callback, issues the app JWT |

The React frontend talks to Express only through `client/src/api/capsulesApi.js`, using
`fetch` with `credentials: "include"` so the `token` cookie is sent automatically.

## OAuth & JWT flow

1. `/login` redirects the browser to GitHub's OAuth authorize URL.
2. GitHub redirects back to `/auth/github/callback?code=...`.
3. The Express backend (`server/auth.js`) exchanges the code for a GitHub access token, fetches
   the GitHub profile, and **signs its own JWT** (`jsonwebtoken`, `HS256`) containing the
   GitHub user id (`sub`), login and name. The GitHub access token itself is discarded — it is
   never stored or returned to the browser.
4. The JWT is set as a `Secure, HttpOnly` cookie named `token` (`sameSite: "lax"`, 7-day
   expiry; `secure` is only enabled when `NODE_ENV=production`, so it also works over local
   HTTP during development).
5. `requireAuth` middleware (`server/auth.js`) reads `req.cookies.token`, verifies it with
   `jwt.verify`, and attaches the decoded payload to `req.user`. It returns `401` if the cookie
   is missing or verification fails.
6. `user_id` for every capsule row comes from `req.user.sub` (the verified JWT), never from the
   request body — so a client cannot spoof another user's id.

## Environment variables

Set these in Render's dashboard (or `.env` locally). No secret values are committed.

| Name | Purpose |
|---|---|
| `PORT` | Port Express listens on (Render sets this automatically) |
| `NODE_ENV` | `production` on Render — enables `Secure` cookies and static file serving |
| `APP_URL` | Public base URL, used to build the GitHub OAuth redirect URI |
| `JWT_SECRET` | Signing secret for the application JWT |
| `GITHUB_CLIENT_ID` | GitHub OAuth App client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App client secret |

### Creating the GitHub OAuth App

1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.
2. Homepage URL: your deployed URL (or `http://localhost:4000` for local dev).
3. Authorization callback URL: `<APP_URL>/auth/github/callback`.
4. Copy the client ID and generate a client secret into `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`.

## Database

SQLite via `better-sqlite3`, single `capsules` table, schema in `server/db.js`, created
automatically on first run (`CREATE TABLE IF NOT EXISTS`). Every row stores `user_id` (the
GitHub user id from the verified JWT); all reads/updates/deletes filter by
`WHERE user_id = ?` so users can only ever touch their own records.

**Persistence limitation:** on Render's free web service the filesystem is ephemeral — the
SQLite file is wiped on restart/redeploy. This is acceptable for demonstrating CRUD behaviour
but is not durable storage. For persistent storage, swap `better-sqlite3` for a hosted
PostgreSQL instance (e.g. Render PostgreSQL).

## Required cURL checks

Run against the deployed `GET /api/capsules`:

```bash
# Test 1 - no authentication
curl -i https://YOUR-APP/api/capsules
# Required: 401 Unauthorized

# Test 2 - fake / invalid JWT
curl -i -H "Cookie: token=fake-token-123" https://YOUR-APP/api/capsules
# Required: 401 Unauthorized
```

_Results obtained: fill in after deployment (both returned `401 Unauthorized` in local
testing — see below)._

Local verification during development:

```
$ curl -i http://localhost:4000/api/capsules
HTTP/1.1 401 Unauthorized
{"error":"Unauthorized"}

$ curl -i -H "Cookie: token=fake-token-123" http://localhost:4000/api/capsules
HTTP/1.1 401 Unauthorized
{"error":"Unauthorized"}
```

## Known limitation

_Fill in one honest limitation, e.g.: SQLite storage is ephemeral on Render's free tier, so
capsule data does not survive a redeploy or restart (see Database section above)._

## AI-assisted development

- **Tool used:** Claude Code (Anthropic).
- **Problem found and corrected:** _fill in after you've built/tested this further — e.g. a
  bug you caught in the generated ownership check, or a cookie flag issue._
- **How OAuth/JWT/protected-API behaviour was verified:** local `npm run dev` + `npm --prefix
  client run dev`, manual GitHub OAuth login, and the two required cURL checks above run
  against `http://localhost:4000` before deploying.
- **How CRUD and ownership were verified:** created/edited/deleted capsules through the
  dashboard UI while signed in, confirmed each request appears in the server's request log,
  and confirmed records are scoped with `WHERE user_id = ?` in `server/routes/capsules.js`.
- **One implementation decision:** the dashboard route (`/dashboard`) is enforced client-side
  (the React page immediately calls the protected `GET /api/me`; a `401` redirects back to
  `/`), rather than via server-side page routing, because the actual data protection is
  already enforced by JWT middleware on every `/api/capsules` route — the page-level redirect
  is a UX nicety, not the security boundary.
