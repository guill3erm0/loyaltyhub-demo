import 'dotenv/config';
import { createDatabase } from '../src/database/client';
import { seedDemo } from './seed-demo';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required. Run npm run db:start for local setup.');
  const db = createDatabase(url);
  try {
    await seedDemo(db);
    const businesses = await db.business.findMany({
      orderBy: { slug: 'asc' },
      select: { name: true, _count: { select: { customers: true, movements: true } } },
    });
    for (const { name, _count } of businesses) {
      console.log(`${name}: ${_count.customers} customers, ${_count.movements} movements`);
    }
  } finally {
    await db.$disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Seed failed');
  process.exitCode = 1;
});
