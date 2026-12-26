import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { signup, login, me } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { signupSchema, loginSchema } from '../validation/auth.schemas.js';

// Slows password guessing: 20 failed logins per IP address per 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many failed logins. Try again later.' },
});

export const authRouter = Router();

authRouter.post('/signup', validateBody(signupSchema), signup);
authRouter.post('/login', loginLimiter, validateBody(loginSchema), login);
authRouter.get('/me', authenticate, me);
