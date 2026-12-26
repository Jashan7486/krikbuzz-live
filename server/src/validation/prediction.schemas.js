import { z } from 'zod';
import { BUCKETS } from '../services/points.service.js';

export const predictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1),
  bucket: z.enum(BUCKETS, { error: 'must be 0-5, 6-10 or 11+' }),
});
