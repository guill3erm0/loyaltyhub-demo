import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { seedDemo } from '../../prisma/seed-demo';
import { createDatabase } from '../../src/database/client';
import { testDatabaseUrl } from '../database';
import { startServer, request } from './server';
import { runContended } from './contention';

const db = createDatabase(testDatabaseUrl());
let server: Awaited<ReturnType<typeof startServer>>;
const cafe = 'bruma-coffee';
const salon = 'studio-ambar';
const session = '/demo/session';

before(async () => {
  await seedDemo(db);
  server = await startServer();
});
after(async () => {
  await server?.close();
  await db.$disconnect();
});

function api(path: string, cookie = '', body?: unknown, headers?: Record<string, string>) {
  return request(server.origin + '/api' + path, cookie, body, headers);
}

async function signIn(businessSlug = cafe, role = 'business') {
  const response = await api(session, '', { businessSlug, role });
  assert.equal(response.status, 200);
  const cookie = response.headers.get('set-cookie');
  assert.ok(cookie);
  return cookie.split(';')[0]!;
}

function findCard(cardCode: string) {
  const slug = cardCode.startsWith('BRU') ? cafe : salon;
  return db.customer.findFirstOrThrow({
    where: { cardCode, business: { slug } },
    include: { movements: { orderBy: { id: 'asc' } } },
  });
}

test('demo sessions are scoped, signed, HTTP-only and restricted to the two personas', async () => {
  const response = await api(session, '', { role: 'business', businessSlug: cafe });
  assert.equal(response.status, 200);
  const header = response.headers.get('set-cookie')!;
  assert.match(header, /HttpOnly/i);
  assert.match(header, /SameSite=Strict/i);
  assert.match(header, /Max-Age=3600/i);
  assert.match(response.headers.get('cache-control')!, /no-store/);
  for (const body of [
    { role: 'admin', businessSlug: cafe },
    { role: 'business', businessSlug: 'unknown' },
    { role: 'customer', businessSlug: cafe, customerId: randomUUID() },
    { role: 'business', businessSlug: cafe, businessId: randomUUID() },
    null,
    [],
  ])
    assert.equal((await api(session, '', body)).status, 400);
});

test('missing or tampered session cookies do not authorize any operation', async () => {
  const cookie = await signIn();
  const forged = cookie.slice(0, -1) + (cookie.endsWith('a') ? 'b' : 'a');
  assert.equal((await api('/customers', forged)).status, 401);
  assert.equal((await api('/customers')).status, 401);
  assert.equal((await api('/card')).status, 401);
  assert.equal((await api('/movements')).status, 401);
  assert.equal((await api('/customers/' + randomUUID() + '/stamps', '', {})).status, 401);
});

test('each business sees only its customers and movement history', async () => {
  for (const [slug, prefix, count, history, cost] of [
    [cafe, 'BRU-', 12, 89, 8],
    [salon, 'AMB-', 10, 42, 5],
  ] as const) {
    const cookie = await signIn(slug);
    const list = await api('/customers', cookie);
    assert.equal(list.status, 200);
    assert.match(list.headers.get('cache-control')!, /no-store/);
    assert.equal(list.data.business.slug, slug);
    assert.equal(list.data.business.stampsRequired, cost);
    const customers = list.data.customers;
    assert.equal(customers.length, count);
    for (const customer of customers) assert.ok(customer.cardCode.startsWith(prefix));
    const movements = await api('/movements', cookie);
    assert.equal(movements.status, 200);
    assert.equal(movements.data.movements.length, history);
    const ids = new Set(customers.map((c: { id: string }) => c.id));
    for (const entry of movements.data.movements) {
      assert.ok(ids.has(entry.customerId));
      assert.ok(entry.customer.cardCode.startsWith(prefix));
    }
    const first = customers[0];
    const detail = await api('/customers/' + first.id, cookie);
    assert.equal(detail.status, 200);
    assert.equal(detail.data.customer.id, first.id);
    for (const movement of detail.data.movements) assert.equal(movement.customerId, first.id);
  }
});

test('a customer sees only the server-assigned card and cannot access merchant actions', async () => {
  for (const [slug, code] of [
    [cafe, 'BRU-001'],
    [salon, 'AMB-001'],
  ] as const) {
    const cookie = await signIn(slug, 'customer');
    const card = await api('/card', cookie);
    assert.equal(card.status, 200);
    assert.equal(card.data.business.slug, slug);
    assert.equal(card.data.card.cardCode, code);
    assert.equal(card.data.card.stampsNeeded, 1);
    assert.equal(card.data.card.availableRewards, 0);
    const target = '/customers/' + (await findCard(code)).id;
    for (const path of ['/customers', '/movements', target])
      assert.equal((await api(path, cookie)).status, 403);
    assert.equal((await api(target + '/stamps', cookie, {})).status, 403);
    assert.equal((await api(target + '/redemptions', cookie, { expectedCycle: 1 })).status, 403);
    assert.equal((await api('/card?customerId=' + randomUUID(), cookie)).status, 400);
  }
  assert.equal((await api('/card', await signIn())).status, 403);
});

test('foreign cards are indistinguishable from unknown cards for reads, stamps and redemptions', async () => {
  for (const [slug, code] of [
    [cafe, 'AMB-002'],
    [salon, 'BRU-002'],
  ] as const) {
    const cookie = await signIn(slug);
    const foreign = await findCard(code);
    for (const id of [foreign.id, randomUUID()]) {
      const path = '/customers/' + id;
      for (const res of [
        await api(path, cookie),
        await api(path + '/stamps', cookie, {}),
        await api(path + '/redemptions', cookie, { expectedCycle: 1 }),
      ]) {
        assert.equal(res.status, 404);
        assert.deepEqual(res.data, { error: 'CUSTOMER_NOT_FOUND' });
      }
    }
    assert.equal((await api('/customers?businessId=' + foreign.businessId, cookie)).status, 400);
    assert.equal((await api('/movements?businessId=' + foreign.businessId, cookie)).status, 400);
    assert.deepEqual(await findCard(code), foreign);
  }
});

test('invalid inputs, forged prices, extra stamps and cross-origin writes leave the card unchanged', async () => {
  const cookie = await signIn();
  const original = await findCard('BRU-002');
  const path = '/customers/' + original.id;
  assert.equal((await api('/customers/not-a-uuid', cookie)).status, 400);
  for (const body of [
    {},
    { expectedCycle: 0 },
    { expectedCycle: '1' },
    { expectedCycle: 1.5 },
    { expectedCycle: 2147483648 },
    { expectedCycle: 1, stampsRequired: 1 },
    { expectedCycle: 1, businessId: original.businessId },
  ]) {
    assert.equal((await api(path + '/redemptions', cookie, body)).status, 400);
  }
  const stamps = path + '/stamps';
  assert.equal((await api(stamps, cookie, { stampDelta: 100 })).status, 400);
  assert.equal((await api(stamps, cookie, {}, { origin: 'https://other.invalid' })).status, 403);
  assert.equal((await api(stamps, cookie, {}, { 'content-type': 'text/plain' })).status, 415);
  assert.deepEqual(await findCard('BRU-002'), original);
});

test('a merchant stamp updates the assigned customer card and records one movement', async () => {
  const customer = await signIn(salon, 'customer');
  const original = await findCard('AMB-001');
  const path = '/customers/' + original.id;
  const response = await api(path + '/stamps', await signIn(salon), {});
  assert.equal(response.status, 201);
  assert.equal(response.data.movement.stampDelta, 1);
  assert.equal(response.data.card.stampBalance, 5);
  const updated = await findCard('AMB-001');
  assert.equal(updated.stampBalance, 5);
  assert.equal(updated.rewardCycle, 1);
  assert.equal(updated.movements.length, 5);
  const card = (await api('/card', customer)).data.card;
  assert.equal(card.stampsNeeded, 0);
  assert.equal(card.availableRewards, 1);
});

test('insufficient balance returns 409 and writes nothing', async () => {
  const original = await findCard('BRU-003');
  const result = await api('/customers/' + original.id + '/redemptions', await signIn(), {
    expectedCycle: 1,
  });
  assert.equal(result.status, 409);
  assert.deepEqual(result.data, { error: 'INSUFFICIENT_STAMPS' });
  assert.deepEqual(await findCard('BRU-003'), original);
});

test('redemption uses the salon cost, preserves extra stamps and rejects a replay', async () => {
  const original = await findCard('AMB-005');
  const cookie = await signIn(salon);
  const redeem = () =>
    api('/customers/' + original.id + '/redemptions', cookie, { expectedCycle: 1 });
  const result = await redeem();
  assert.equal(result.status, 201);
  assert.equal(result.data.movement.stampDelta, -5);
  assert.equal(result.data.movement.rewardCycle, 1);
  assert.equal(result.data.card.stampBalance, 1);
  assert.equal(result.data.card.rewardCycle, 2);
  const retry = await redeem();
  assert.equal(retry.status, 409);
  assert.deepEqual(retry.data, { error: 'CYCLE_MISMATCH' });
  const updated = await findCard('AMB-005');
  assert.equal(updated.stampBalance, 1);
  assert.equal(updated.rewardCycle, 2);
  assert.equal(updated.movements.length, 7);
});

for (const code of ['BRU-002', 'BRU-005']) {
  test(`${code}: concurrent requests for one cycle yield 201 and 409 with exactly one debit`, async () => {
    const original = await findCard(code);
    const cookie = await signIn();
    const path = '/customers/' + original.id + '/redemptions';
    const responses = await runContended(original, () => api(path, cookie, { expectedCycle: 1 }));
    assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
    assert.deepEqual(responses.find((r) => r.status === 409)?.data, { error: 'CYCLE_MISMATCH' });
    const updated = await findCard(code);
    assert.equal(updated.stampBalance, original.stampBalance - 8);
    assert.equal(updated.rewardCycle, 2);
    const redemptions = updated.movements.filter((m) => m.type === 'REDEEM');
    assert.equal(redemptions.length, 1);
    assert.equal(redemptions[0]?.stampDelta, -8);
    assert.equal(redemptions[0]?.rewardCycle, 1);
    if (code === 'BRU-005') {
      assert.equal((await api(path, cookie, { expectedCycle: 2 })).status, 201);
      const final = await findCard(code);
      assert.equal(final.stampBalance, 0);
      assert.equal(final.rewardCycle, 3);
    }
  });
}

test('two simultaneous stamps are both credited', async () => {
  const original = await findCard('BRU-004');
  const cookie = await signIn();
  const results = await runContended(original, () =>
    api('/customers/' + original.id + '/stamps', cookie, {}),
  );
  assert.deepEqual(
    results.map((r) => r.status),
    [201, 201],
  );
  const updated = await findCard('BRU-004');
  assert.equal(updated.stampBalance, 2);
  assert.equal(updated.movements.length, 2);
  assert.equal(updated.rewardCycle, 1);
});

test('a concurrent stamp and redemption preserve the extra stamp in either order', async () => {
  const original = await findCard('BRU-001');
  const path = '/customers/' + original.id;
  const cookie = await signIn();
  const stamp = () => api(path + '/stamps', cookie, {});
  const redeem = () => api(path + '/redemptions', cookie, { expectedCycle: 1 });
  // Reach exactly eight stamps before both writers start.
  assert.equal((await stamp()).data.card.stampBalance, 8);
  const results = await runContended(original, stamp, redeem);
  assert.deepEqual(
    results.map((r) => r.status),
    [201, 201],
  );
  const updated = await findCard('BRU-001');
  assert.equal(updated.stampBalance, 1);
  assert.equal(updated.rewardCycle, 2);
  assert.equal(updated.movements.length, 10);
  assert.equal(
    updated.movements.reduce((total, m) => total + m.stampDelta, 0),
    1,
  );
});

test('a conflict on the partial index rolls back the card update', async () => {
  const { businessId, id: customerId } = await findCard('AMB-002');
  // Force a conflict after the balance check to exercise transaction rollback.
  await db.movement.create({
    data: { businessId, customerId, type: 'REDEEM', stampDelta: -5, rewardCycle: 1 },
  });
  const before = await findCard('AMB-002');
  const result = await api('/customers/' + customerId + '/redemptions', await signIn(salon), {
    expectedCycle: 1,
  });
  assert.equal(result.status, 409);
  assert.deepEqual(result.data, { error: 'CYCLE_MISMATCH' });
  assert.deepEqual(await findCard('AMB-002'), before);
});

test('two businesses can use the same customer UUID without sharing reads or writes', async () => {
  const original = await findCard('BRU-006');
  const { businessId } = await findCard('AMB-004');
  await db.customer.create({
    data: { businessId, id: original.id, cardCode: 'AMB-999', name: 'Duplicate UUID' },
  });
  const path = '/customers/' + original.id;
  const cookie = await signIn(salon);
  assert.equal((await api(path, cookie)).data.customer.cardCode, 'AMB-999');
  assert.equal((await api(path + '/stamps', cookie, {})).status, 201);
  const result = await api(path, cookie);
  assert.equal(result.data.movements.length, 1);
  assert.equal(result.data.customer.stampBalance, 1);
  assert.deepEqual(await findCard('BRU-006'), original);
});
