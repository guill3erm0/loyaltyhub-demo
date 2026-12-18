import { setTimeout as delay } from 'node:timers/promises';
import { Client } from 'pg';
import { testDatabaseUrl } from '../database';

async function waitForBothWriters(client: Client) {
  const deadline = Date.now() + 6000;
  while (Date.now() < deadline) {
    // This database is private to the HTTP suite. Only these two requests are running.
    await client.query('SELECT pg_stat_clear_snapshot()');
    const result = await client.query(`SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid()
      AND cardinality(pg_blocking_pids(pid))>0`);
    if (result.rows[0].waiting >= 2) return;
    await delay(20);
  }
  throw new Error('Both HTTP requests must reach the database lock before it is released.');
}

export async function runContended<T>(
  card: { businessId: string; id: string },
  send: () => Promise<T>,
  sendSecond: () => Promise<T> = send,
) {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM customers WHERE business_id=$1 AND id=$2 FOR UPDATE', [
      card.businessId,
      card.id,
    ]);
    const requests = Promise.allSettled([send(), sendSecond()]);
    try {
      await waitForBothWriters(client);
    } finally {
      await client.query('ROLLBACK');
      await requests;
    }
    return (await requests).map((result) => {
      if (result.status === 'rejected') throw result.reason;
      return result.value;
    });
  } finally {
    await client.end();
  }
}
