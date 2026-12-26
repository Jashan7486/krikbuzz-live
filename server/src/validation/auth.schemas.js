import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email').max(254));

// bcrypt only reads the first 72 bytes, so longer passwords are rejected
const password = z
  .string()
  .refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long');

// Unknown fields (such as "role") are removed, so nobody can sign up as admin
export const signupSchema = z.object({
  email,
  password: password.min(8, 'Password must be at least 8 characters'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50),
});

export const loginSchema = z.object({
  email,
  password: password.min(1, 'Password is required'),
});
