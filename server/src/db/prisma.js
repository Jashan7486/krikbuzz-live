import { PrismaClient } from '@prisma/client';

// One shared client (and so one connection pool) for the whole process.
// Prisma connects on first query and reconnects after a database restart.
export const prisma = new PrismaClient();
