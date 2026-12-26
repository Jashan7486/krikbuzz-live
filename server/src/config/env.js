import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().startsWith('postgres', 'must be a PostgreSQL URL'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  SIM_ENABLED: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
  // The demo needs at least one ball every 3 seconds
  SIM_INTERVAL_MS: z.coerce.number().int().min(500).max(2900).default(2500),
  // Without a key, chat rejects messages because they cannot be moderated
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODERATION_MODEL: z.string().default('openai/gpt-oss-20b'),
  GROQ_ASK_MODEL: z.string().default('openai/gpt-oss-120b'),
  GROQ_COMMENTARY_MODEL: z.string().default('qwen/qwen3.8-27b'),
  // Minimum gap between AI commentary calls. 0 = every ball (needs a paid plan)
  COMMENTARY_AI_GAP_MS: z.coerce.number().int().min(0).default(60000),
  // Number of proxies in front of the server (1 on Render), so rate limits
  // see each visitor's own address
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Old demo replays beyond this many balls are deleted to fit a small free
  // database. 0 keeps everything
  DEMO_KEEP_BALLS: z.coerce.number().int().min(0).default(20000),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
});

const result = schema.safeParse(process.env);

if (!result.success) {
  // Stop at startup with a readable message instead of failing later
  console.error('Invalid environment variables:');
  for (const issue of result.error.issues) {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = result.data;
