# API

Base path `/api`. Protected routes need `Authorization: Bearer <token>`.
Errors are `{ "error": "message" }`.

| Method | Path | Auth | Body | Success |
|---|---|---|---|---|
| GET | /health | none | | `{ status: "ok" }` |
| GET | /health/db | none | | `{ status, database }` |
| POST | /auth/signup | none | `{ email, password, name }` | 201 `{ token, user }` |
| POST | /auth/login | none | `{ email, password }` | `{ token, user }` |
| GET | /auth/me | user | | `{ user }` |
| GET | /matches | none | | `{ matches }` |
| GET | /matches/:id | none | | `{ match }` |
| GET | /matches/:id/balls?since=seq | none | | `{ balls }` ascending |
| POST | /matches/:id/simulate | admin | `{ count? }` 1 to 36 | 201 `{ balls }` |
| POST | /matches/:id/predictions | user | `{ innings, over, bucket }` | 201 `{ prediction }` |
| GET | /matches/:id/predictions/me | user | | `{ nextOver, predictions }` |
| GET | /matches/:id/leaderboard | none | | `{ leaderboard }` |
| GET | /matches/:id/chat | none | | `{ messages }` latest 50 |
| POST | /matches/:id/chat | user | `{ text }` | 201 `{ message }` |
| POST | /matches/:id/ask | user | `{ question }` | `{ answer }` |

Status codes: 400 invalid input, 401 not signed in, 403 not admin, 404 unknown,
409 duplicate or locked, 413 body too large, 422 abusive message,
429 too many requests, 503 moderation or database unavailable.

## WebSocket
`/ws?matchId=<id>&since=<seq>` (`wss://` in production).

| type | Fields |
|---|---|
| ball | `seq`, `innings`, `over`, `ballInOver`, `batsman`, `bowler`, `runs`, `extras`, `extraType`, `isWicket`, ... |
| commentary | `seq`, `text`, `source` (`ai` or `template`) |
| chat | `message` |
| leaderboard | `leaderboard` |

Invalid requests are closed with code 1008.
