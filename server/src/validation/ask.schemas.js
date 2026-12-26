import { z } from 'zod';

export const askSchema = z.object({
  question: z.string().trim().min(3, 'Ask a question').max(300, 'Question is too long'),
});
