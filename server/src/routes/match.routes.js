import { Router } from 'express';
import { list, detail, balls, simulate } from '../controllers/match.controller.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { create, mine, board } from '../controllers/prediction.controller.js';
import { post, history } from '../controllers/chat.controller.js';
import { createChatRateLimit } from '../middleware/chatRateLimit.js';
import { ask } from '../controllers/ask.controller.js';
import { validateBody } from '../middleware/validate.js';
import { simulateSchema } from '../validation/match.schemas.js';
import { chatSchema } from '../validation/chat.schemas.js';
import { askSchema } from '../validation/ask.schemas.js';
import { predictionSchema } from '../validation/prediction.schemas.js';

export const matchRouter = Router();

// Scores are public
matchRouter.get('/', list);
matchRouter.get('/:id', detail);
matchRouter.get('/:id/balls', balls);

matchRouter.get('/:id/leaderboard', board);
matchRouter.get('/:id/predictions/me', authenticate, mine);
matchRouter.post('/:id/predictions', authenticate, validateBody(predictionSchema), create);

matchRouter.get('/:id/chat', history);
matchRouter.post('/:id/chat', authenticate, validateBody(chatSchema), createChatRateLimit(), post);

matchRouter.post('/:id/ask', authenticate, validateBody(askSchema), createChatRateLimit(10), ask);

matchRouter.post(
  '/:id/simulate',
  authenticate,
  requireAdmin,
  validateBody(simulateSchema),
  simulate,
);
