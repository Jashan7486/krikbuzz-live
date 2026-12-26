# Krikbuzz Live: architecture

## Diagram
```mermaid
flowchart LR
  UI[React on Vercel] -- HTTPS REST --> API[Express on Render]
  API -- WSS ball, commentary, chat, leaderboard --> UI
  SIM[Simulator, one per cluster] --> SVC[Services]
  API --> SVC
  SVC -- transaction + pg_notify --> DB[(PostgreSQL)]
  DB -- LISTEN --> HUB[WebSocket hub]
  HUB --> API
  API -- server side only --> AI[Groq]
```
Layers: routes, controllers, services, Prisma. The simulator runs inside the API
process; a PostgreSQL advisory lock ensures only one runs.

## Data model
```mermaid
erDiagram
  User ||--o{ Prediction : makes
  User ||--o{ ChatMessage : writes
  Match ||--o{ Ball : has
  Match ||--o{ Prediction : has
  Match ||--o{ ChatMessage : has
  Ball ||--o| Commentary : has
```
- `Ball`: unique `(matchId, seq)`; CHECK constraints on runs, over and legality.
- `Prediction`: unique `(userId, matchId, cycle, innings, over)`.
- `Match`: `lastSeq` rises in the ball's transaction. `cycle` counts demo replays.

## Key flows
- **Ball:** lock match row, derive state from stored balls, insert, score a
  finished over, notify. All in one transaction.
- **Reconnect:** client sends its last `seq`; server replays, then in a per-match
  queue catches up and subscribes, so nothing is missed. Client drops duplicates.
- **Commentary:** written after the commit; nothing waits for it.
- **Ask the Match:** server builds true sentences from the database; the model
  only picks their ids.
- **Chat:** validate, rate limit, AI moderation (fails closed), save, broadcast.

## Trade-offs
| Choice | Why | Cost |
|---|---|---|
| Score calculated from balls | Cannot drift from the feed | More reads; cached per ball |
| PostgreSQL LISTEN/NOTIFY | No extra service | Redis needed at large scale |
| Simulator inside the API | One free service | Shares CPU with requests |
| In-memory chat rate limit | Simple | Per instance |
| Template commentary fallback | Free AI quota is small | Most lines are not AI written |
| Old demo balls are deleted (`DEMO_KEEP_BALLS`) | Fits a 500 MB database | `since=` older than that returns only kept balls |
| Token in localStorage | Stays signed in | Exposed if a script injection existed |
| Model selects facts | Cannot invent numbers | Answers are plain; may pick the wrong fact |

## Scaling
For many more fans: several stateless API instances behind a load balancer,
Redis Pub/Sub in place of `websocket/pubsub.js`, cached scoreboards and recent
balls, a connection pooler and a separate simulator process. Tested only with
50 WebSocket clients.
