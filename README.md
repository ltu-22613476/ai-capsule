# AI Capsule

A private library for saving and managing useful AI prompts. Built for CSE3CWA Assignment 3
(Cloud-Deployed AI Prompt Manager).

## Deployed URL

- **Public URL:** https://ai-capsule-web.onrender.com
- **Cloud platform:** Render (free plan), two services defined in `render.yaml`:
  - `ai-capsule-web` - static site serving the built React app (public URL above)
  - `ai-capsule-api` - Node/Express web service (`https://ai-capsule-api.onrender.com`)

## Stack

- **Frontend:** React 19 + Vite
- **Backend:** Node.js + Express
- **Auth:** GitHub OAuth → Express signs its own application JWT
- **Storage:** SQLite

The frontend and backend are deployed as **two Render services**, but the browser only ever
talks to the web URL. The static site has Render rewrite rules that forward `/api/*`, `/login`
and `/auth/*` to the API service (everything else falls back to `index.html` so `/dashboard`
works). Because the `token` cookie is therefore first-party to the web origin, no CORS
configuration or cross-site cookie settings are needed. All cURL checks below are run against
the web URL. Locally, `server/index.js` also serves the built `client/dist` folder when it
exists, so the app can run as one server.

## Install & run locally

Requires Node.js 20+.

```bash
npm install
```

This installs all the dependencies for both the server and client.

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

1. `/login` generates a random `state`, stores it in a short-lived (5 minute) `HttpOnly`
   `oauth_state` cookie, and redirects the browser to GitHub's OAuth authorize URL with that
   `state`.
2. GitHub redirects back to `/auth/github/callback?code=...&state=...`. The callback rejects the
   request with `400` unless `state` matches the cookie (CSRF protection), then clears the cookie.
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

Set these on the `ai-capsule-api` service in Render's dashboard (or in `.env` locally). No
secret values are committed; `render.yaml` only declares the names (`sync: false` for secrets,
`generateValue` for `JWT_SECRET`).

| Name | Purpose |
|---|---|
| `PORT` | Port Express listens on (Render sets this automatically) |
| `NODE_ENV` | `production` on Render - enables `Secure` cookies |
| `NODE_VERSION` | Node version used by Render's build (set on both services) |
| `APP_URL` | Public **web** URL, used to build the GitHub OAuth redirect URI (`<APP_URL>/auth/github/callback`) |
| `JWT_SECRET` | Signing secret for the application JWT |
| `GITHUB_CLIENT_ID` | GitHub OAuth App client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App client secret |

### Creating the GitHub OAuth App

1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.
2. Homepage URL: your deployed URL (or `http://localhost:4000` for local dev).
3. Authorization callback URL: `<APP_URL>/auth/github/callback`.
4. Copy the client ID and generate a client secret into `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`.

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

Results obtained against the deployed app (2026-09-21):

```bash
$ curl -i https://ai-capsule-web.onrender.com/api/health
HTTP/1.1 200 OK
{"status":"ok"}

$ curl -i https://ai-capsule-web.onrender.com/api/capsules
HTTP/1.1 401 Unauthorized
{"error":"Unauthorized"}

$ curl -i -H "Cookie: token=fake-token-123" https://ai-capsule-web.onrender.com/api/capsules
HTTP/1.1 401 Unauthorized
{"error":"Unauthorized"}
```

## Known limitation

Capsule data is stored in SQLite on Render's ephemeral filesystem, so all records are lost
whenever the API service restarts or is redeployed, and the free instance sleeps after
inactivity (the first request after a sleep can take about 30 seconds). Users would need to
re-create their capsules after a restart; a hosted PostgreSQL database would fix this.

## AI-assisted development

- **Tool used:** Claude Code (Anthropic).
- **Use of Claude for error resolution:** I used Claude to help diagnose and resolve errors during development and deployment, including the GitHub `redirect_uri is not associated with this application` error after deploying, a failed first Render deployment (which led to pinning the Node version in `render.yaml`), and the OAuth redirect problem in local development. I reviewed and tested each fix myself.
- **Problems found and corrected:** The local setup pointed `APP_URL` at the Express port (4000), so after GitHub login the redirect to `/dashboard` hit the API-only dev server and showed no page. In development the React pages are served by Vite (5173), so `APP_URL` and the GitHub callback URL had to use 5173.
- **How OAuth/JWT behaviour was verified:** GitHub OAuth login on the deployed URL landed on `/dashboard`, and the two required cURL checks above (both `401`) run against the deployed URL, plus the same checks locally before deploying.
- **How CRUD and ownership were verified:** Once I've signed in I created / edited / deleted capsules from the dashboard UI, confirmed each request appears in the server's request log and confirmed records are recorded with the `WHERE user_id = ?` in `server/routes/capsules.js`
- **Deployment decision:** The frontend and backend are separate Render services, but the web (frontend) service proxies (redirects) `/api`, `/login` and `/auth` to the API (backend) with Render rewrite rules. I chose this over calling the API cross-origin because `*.onrender.com` sites are cross-site to each other, and browsers such as Safari block third-party cookies, which would break the `token` cookie. Proxying keeps the cookie first-party and removes the need for CORS.
