import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// upsert makes the seed safe to run more than once
await prisma.match.upsert({
  where: { id: 'demo' },
  update: {},
  create: { id: 'demo', teamA: 'Mumbai Mavericks', teamB: 'Delhi Dynamos' },
});
console.log('Seeded match "demo"');

// Test logins for reviewers. Passwords come from the environment, not the code
const accounts = [
  ['fan@krikbuzz.test', 'Test Fan', 'FAN', process.env.SEED_FAN_PASSWORD],
  ['admin@krikbuzz.test', 'Test Admin', 'ADMIN', process.env.SEED_ADMIN_PASSWORD],
];
for (const [email, name, role, password] of accounts) {
  if (!password) continue;
  if (password.length < 8) throw new Error(`Password for ${email} needs 8+ characters`);
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role },
    create: { email, name, role, passwordHash },
  });
  console.log(`Seeded ${email}`);
}
await prisma.$disconnect();
