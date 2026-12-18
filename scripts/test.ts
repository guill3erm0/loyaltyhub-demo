import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { Client } from 'pg';

function testFiles(): string[] {
  const selected = process.argv.slice(2);
  if (selected.length) return selected;
  return readdirSync('test')
    .filter((name) => name.endsWith('.test.ts'))
    .map((name) => resolve('test', name));
}

function run(args: string[], url: URL) {
  execFileSync(process.execPath, args, {
    stdio: 'inherit',
    windowsHide: true,
    env: {
      ...process.env,
      DATABASE_URL: url.href,
      TEST_DATABASE_URL: url.href,
      DEMO_SESSION_SECRET: randomBytes(32).toString('hex'),
    },
  });
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Run npm run db:start first.');
  const url = new URL(process.env.DATABASE_URL);
  if (
    url.hostname !== '127.0.0.1' ||
    url.port !== '55433' ||
    url.pathname !== '/loyaltyhub' ||
    url.search
  ) {
    throw new Error('Tests require the local LoyaltyHub PostgreSQL instance.');
  }
  const admin = new Client({ connectionString: url.href, connectionTimeoutMillis: 5000 });
  const name = 'loyaltyhub_test_' + randomBytes(10).toString('hex');
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    try {
      url.pathname = '/' + name;
      run([resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], url);
      run(['--import', 'tsx', '--test', '--test-concurrency=1', ...testFiles()], url);
    } finally {
      await admin.query(`DROP DATABASE "${name}"`);
    }
  } finally {
    await admin.end();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Tests failed');
  process.exitCode = 1;
});
