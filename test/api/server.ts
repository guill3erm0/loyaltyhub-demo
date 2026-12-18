import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import next from 'next';
import { testDatabaseUrl } from '../database';

export async function startServer() {
  testDatabaseUrl();
  const app = next({ dev: false, hostname: '127.0.0.1' });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  return {
    origin: `http://127.0.0.1:${address.port}`,
    async close() {
      server.close();
      await once(server, 'close');
      await app.close();
    },
  };
}

export async function request(
  url: string,
  cookie = '',
  body?: unknown,
  extraHeaders: Record<string, string> = {},
) {
  const post = body !== undefined;
  const response = await fetch(url, {
    method: post ? 'POST' : 'GET',
    headers: {
      cookie,
      ...(post ? { 'Content-Type': 'application/json', origin: new URL(url).origin } : {}),
      ...extraHeaders,
    },
    body: post ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const json = response.headers.get('content-type')?.includes('application/json');
  const data = json ? await response.json() : null;
  if (!json) await response.body?.cancel();
  return { status: response.status, data, headers: response.headers };
}
