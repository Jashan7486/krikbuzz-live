import { pipeline } from 'node:stream/promises';
import * as matchService from '../services/match.service.js';
import { generateBall } from '../services/ball.service.js';
import { sinceSchema } from '../validation/match.schemas.js';
import { HttpError } from '../utils/httpError.js';

export async function list(req, res) {
  res.json({ matches: await matchService.listMatches() });
}

export async function detail(req, res) {
  res.json({ match: await matchService.getMatch(req.params.id) });
}

export async function balls(req, res) {
  const since = sinceSchema.safeParse(req.query.since);
  if (!since.success) throw new HttpError(400, since.error.issues[0].message);
  const batches = await matchService.ballsSince(req.params.id, since.data);
  // Same JSON as res.json({ balls }), written one batch at a time
  async function* body() {
    let separator = '';
    yield '{"balls":[';
    for await (const batch of batches) {
      yield separator + batch.map((ball) => JSON.stringify(ball)).join(',');
      separator = ',';
    }
    yield ']}';
  }
  res.type('json');
  await pipeline(body, res).catch((error) => {
    // The fan closing the page early is not an error
    if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw error;
  });
}

export async function simulate(req, res) {
  const created = [];
  for (let i = 0; i < req.body.count; i += 1) {
    created.push(await generateBall(req.params.id));
  }
  res.status(201).json({ balls: created });
}
