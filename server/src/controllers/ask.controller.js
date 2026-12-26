import { askMatch } from '../ai/ask.js';

export async function ask(req, res) {
  res.json({ answer: await askMatch(req.params.id, req.body.question) });
}
