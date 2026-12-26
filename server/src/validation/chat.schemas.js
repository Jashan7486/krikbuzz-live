import { z } from 'zod';

export const chatSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Message is empty')
    .max(300, 'Message is longer than 300 characters')
    .refine((value) => !value.includes('\0'), 'Message has invalid characters'),
});
