// Usage: npm run admin:promote -- someone@example.com
import 'dotenv/config';
import { prisma } from '../src/db/prisma.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Give the email of an existing user');
  process.exit(1);
}

const { count } = await prisma.user.updateMany({ where: { email }, data: { role: 'ADMIN' } });
console.log(count ? `${email} is now an admin` : 'No user with that email. Sign up first.');
await prisma.$disconnect();
process.exit(count ? 0 : 1);
