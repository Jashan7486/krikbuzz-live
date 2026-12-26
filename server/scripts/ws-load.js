// Connects 50 clients to a running server and checks every ball reaches all.
// Usage: npm run test:ws50  (optional: npm run test:ws50 -- https://your-api)
import WebSocket from 'ws';

const API = process.argv[2] ?? 'http://localhost:4000';
const CLIENTS = 50;
const SECONDS = 15;

const { match } = await (await fetch(`${API}/api/matches/demo`)).json();
const url = `${API.replace(/^http/, 'ws')}/ws?matchId=demo&since=${match.lastSeq}`;
const arrivals = new Map(); // seq -> arrival times
const received = [];
const sockets = [];

await Promise.all(Array.from({ length: CLIENTS }, (_, i) => new Promise((resolve, reject) => {
  const socket = new WebSocket(url);
  received[i] = [];
  socket.on('message', (data) => {
    const { type, seq } = JSON.parse(data);
    if (type !== 'ball') return;
    received[i].push(seq);
    if (!arrivals.has(seq)) arrivals.set(seq, []);
    arrivals.get(seq).push(Date.now());
  });
  socket.on('open', resolve);
  socket.on('error', reject);
  sockets.push(socket);
})));

console.log(`${CLIENTS} clients connected. Listening for ${SECONDS}s...`);
await new Promise((resolve) => setTimeout(resolve, SECONDS * 1000));
sockets.forEach((s) => s.close());

// Ignore a ball still in flight when we stopped
const settled = [...arrivals].filter(([, times]) => Date.now() - times[0] > 1000);
const last = Math.max(0, ...settled.map(([seq]) => seq));
const complete = received.every((list) => {
  const seen = list.filter((seq) => seq <= last);
  return seen.length === last - match.lastSeq
    && seen.every((seq, i) => seq === match.lastSeq + 1 + i);
});
const spread = Math.max(0, ...settled.map(([, t]) => Math.max(...t) - Math.min(...t)));
const passed = settled.length > 0 && complete && spread < 1000;

console.log(`Balls: ${settled.length}`);
console.log(`Every client got every ball, in order: ${complete}`);
console.log(`Largest gap between first and last client: ${spread} ms`);
console.log(passed ? 'PASS' : 'FAIL');
process.exit(passed ? 0 : 1);
