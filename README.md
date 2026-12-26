# Krikbuzz Live

Real-time cricket match centre: live score, ball-by-ball feed with reconnect
replay, over predictions, leaderboard, moderated fan chat and match Q&A.

**Live app:** https://krikbuzz-live-sigma-vert.vercel.app 

**API:** https://krikbuzz-api-o8no.onrender.com

React, Vite, Tailwind, Node, Express, `ws`, PostgreSQL, Prisma, JWT, bcrypt, Groq.
See [ARCHITECTURE.md](ARCHITECTURE.md), [API](docs/API.md) and
[walkthrough notes](docs/WALKTHROUGH.md).

## Test logins
| Role | Email | Password |
|---|---|---|
| Fan | fan@krikbuzz.test | pagalhaitu |
| Admin | admin@krikbuzz.test | pagalhaitu |

## Feature status
| Feature | Status |
|---|---|
| Signup, login, fan and admin roles | Done |
| Demo simulator, scoring, ball history | Done; old replays are trimmed |
| WebSocket broadcast and replay (tested with 50 clients) | Done |
| Predictions and leaderboard | Done |
| Chat, rate limit, AI moderation | Done; rejects messages if Groq is unavailable |
| AI commentary | Partial: free quota allows AI on some balls, others use a template |
| Ask the Match | Done; falls back to keyword matching |

## Local setup (Windows PowerShell)
Needs Node 22.12+ and PostgreSQL 14+.

    cd server
    npm.cmd install
    Copy-Item .env.example .env      # then edit DATABASE_URL, JWT_SECRET, GROQ_API_KEY
    npm.cmd run db:deploy
    npx.cmd prisma generate
    npm.cmd run db:seed
    npm.cmd run dev

In a second terminal:

    cd client
    npm.cmd install
    Copy-Item .env.example .env
    npm.cmd run dev

Create the `krikbuzz` database first (pgAdmin or `createdb`). Open
http://localhost:5173. Every variable is described in `server/.env.example`.

## Tests
`npm.cmd test` in `server` (needs PostgreSQL; Groq is faked). With the server
running: `npm.cmd run test:ws50`, and `npm.cmd run test:groq` for a real key.

## Deployment
**Database (Supabase):** use the *Session pooler* connection string.

**API (Render web service):** root directory `server`
- Build: `npm ci --include=dev && npx prisma generate && npx prisma migrate deploy && npm run db:seed`
- Start: `npm start`
- Variables: `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `GROQ_API_KEY`,
  `CLIENT_ORIGIN` (frontend URL, no trailing slash), `TRUST_PROXY=1`,
  `SEED_FAN_PASSWORD`, `SEED_ADMIN_PASSWORD`

**Frontend (Vercel):** root directory `client`, variable `VITE_API_URL` = API URL.

A free Render service sleeps when idle, so an uptime monitor requests
`/api/health` every 5 minutes.

## AI usage log
| Tool | Used for |
|---|---|
| Claude (Anthropic) | Wrote the application code, tests and documentation, stage by stage, and ran tests in its own environment |
| Me | ADD: what you ran, tested, decided, changed or debugged |
| Groq models (in the app) | Chat moderation, commentary, choosing facts for Ask the Match |

## Troubleshooting
- `P1000`: wrong database password; URL-encode `@ # : /` in it.
- `P1001`: database not reachable. On Render use the Session pooler string.
- Browser shows CORS errors: `CLIENT_ORIGIN` must equal the frontend URL exactly.
- Chat returns 503: check `GROQ_API_KEY` and its quota.
- `EPERM` during `prisma generate`: stop the running server first.
