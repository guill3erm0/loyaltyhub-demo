import { createDatabase } from './client';

const cache = globalThis as typeof globalThis & {
  loyaltyDb?: ReturnType<typeof createDatabase>;
};

export function database() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  return (cache.loyaltyDb ??= createDatabase(url));
}
