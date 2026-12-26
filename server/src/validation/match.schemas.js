import { z } from 'zod';

export const sinceSchema = z
  .string()
  .regex(/^\d+$/, 'since must be a whole number, 0 or more')
  .transform(Number)
  .pipe(z.number().max(2147483647, 'since is too large'))
  .default(0);

export const simulateSchema = z.object({
  count: z.number().int().min(1).max(36).default(1),
});
