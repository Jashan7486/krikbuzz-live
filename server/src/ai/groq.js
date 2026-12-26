import { env } from '../config/env.js';

const URL = 'https://api.groq.com/openai/v1/chat/completions';

// One place that talks to Groq. Throws on any problem; callers decide what to do
export async function groqChat(body, { timeoutMs = 5000 } = {}) {
  if (!env.GROQ_API_KEY) throw new Error('GROQ_API_KEY is not set');

  const response = await fetch(URL, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.GROQ_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 200);
    throw new Error(`Groq returned ${response.status}: ${detail}`);
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? '';
}
