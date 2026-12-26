import { Router } from 'express';
import { health, databaseHealth } from '../controllers/health.controller.js';

export const healthRouter = Router();

healthRouter.get('/', health);
healthRouter.get('/db', databaseHealth);
