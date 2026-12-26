import * as chat from '../services/chat.service.js';

export async function post(req, res) {
  const message = await chat.postMessage(req.user.id, req.params.id, req.body.text);
  res.status(201).json({ message });
}

export async function history(req, res) {
  res.json({ messages: await chat.recentMessages(req.params.id) });
}
