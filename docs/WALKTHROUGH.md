# Walkthrough answers

**1. How does a disconnected fan get missed balls?**
The browser keeps the last `seq` it saw and reconnects with `since=<seq>`. The
server sends every later ball in order. The client ignores any `seq` it already
has. Code: `hooks/useMatchSocket.js`, `websocket/hub.js`.

**2. How do replay and live delivery avoid a race?**
Replay runs first. Then, inside a per-match task queue, the server fetches any
last balls and subscribes the socket. Broadcasts use the same queue, so nothing
can run between those two steps. Balls are always read from the database in
`seq` order.

**3. How is commentary non-blocking?**
The ball is committed and announced first. The commentator listens afterwards
and nothing awaits it. A timeout or error falls back to a factual template.

**4. How are invented statistics prevented?**
The server computes true sentences from stored balls. The model returns only
their ids. It cannot write a number, though it can choose an irrelevant fact.

**5. How are predictions locked and scored?**
Creating a prediction and creating a ball lock the same match row. An over is
closed once it has any delivery. A unique constraint stops duplicates. Scoring
happens in the transaction of the ball that completes the over.

**6. How would it handle 100,000 fans?**
It would not as built: it is tested with 50. It needs many WebSocket servers
behind a load balancer, Redis to fan out ready-made messages, recent balls and
scoreboards cached so reconnects do not hit PostgreSQL, a connection pooler for
the REST traffic, a separate simulator process, jittered reconnect delays, and
load testing to size it. For example, at 10,000 sockets per server that is at
least ten servers (an assumption to verify).

**7. What would Redis Pub/Sub change?**
PostgreSQL `LISTEN/NOTIFY` already tells each instance about new data. Redis
would replace `websocket/pubsub.js`, carry the message itself so instances do
not each query the database, and hold the chat rate limit, which is now per
process.

**8. Security and database decisions**
bcrypt (12 rounds), short-lived JWTs, admin role read from the database, input
validation, login and chat rate limits, moderation that fails closed, secrets
only in environment variables. Unique constraints, foreign keys, CHECK
constraints and transactions keep data valid.

## Known limitations
- Free Groq quota cannot cover AI commentary on every ball.
- The token is in `localStorage`, exposed if the site had a script injection flaw.
- Ball history grows without limit while the demo runs.
- `npm audit` reports high severity items inside the Prisma tool's dependencies;
  the offered fix is a major upgrade.
