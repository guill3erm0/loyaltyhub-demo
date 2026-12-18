import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { seedDemo } from '../prisma/seed-demo';
import { createDatabase } from '../src/database/client';
import { testDatabaseUrl } from './database';

const db = createDatabase(testDatabaseUrl());
const now = new Date('2027-01-11T12:00:00Z');
const day = 86_400_000;

function snapshot() {
  return db.business.findMany({
    orderBy: { slug: 'asc' },
    include: {
      customers: {
        orderBy: { cardCode: 'asc' },
        include: { movements: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } },
      },
    },
  });
}

before(async () => {
  await seedDemo(db, now);
});
after(async () => {
  await db.$disconnect();
});

test('two fictional businesses have the agreed rewards and customer counts', async () => {
  const businesses = await snapshot();
  assert.deepEqual(
    businesses.map((b) => [b.slug, b.name, b.rewardName, b.stampsRequired, b.customers.length]),
    [
      ['bruma-coffee', 'Bruma Coffee', 'Café gratis', 8, 12],
      ['studio-ambar', 'Studio Ámbar', 'Corte gratis', 5, 10],
    ],
  );
});

test('demo cards include new, nearly ready, redeemable, surplus and repeat customers', async () => {
  const businesses = await snapshot();
  const cards = businesses.flatMap((b) => b.customers);
  const examples = [
    ['BRU-001', 'Ana García', 7, 1],
    ['BRU-002', 'Marcos Ruiz', 8, 1],
    ['BRU-003', 'Lucía Pérez', 3, 1],
    ['BRU-004', 'Daniel Martín', 0, 1],
    ['BRU-005', 'Sara López', 16, 1],
    ['BRU-006', 'Pablo Díaz', 2, 2],
    ['AMB-001', 'Laura Sánchez', 4, 1],
    ['AMB-002', 'Carlos Vega', 5, 1],
    ['AMB-003', 'Elena Torres', 2, 1],
    ['AMB-004', 'Javier Molina', 0, 1],
    ['AMB-005', 'Marta Gil', 6, 1],
  ] as const;
  for (const [code, name, balance, cycle] of examples) {
    const card = cards.find((c) => c.cardCode === code);
    assert.ok(card, code);
    assert.deepEqual(
      [card.name, card.stampBalance, card.rewardCycle],
      [name, balance, cycle],
      code,
    );
  }
});

test('all histories reconcile chronologically at the correct reward cost', async () => {
  const businesses = await snapshot();
  assert.equal(businesses.length, 2);
  for (const business of businesses) {
    let redemptions = 0;
    const days = new Set<string>();
    for (const card of business.customers) {
      let balance = 0;
      let cycle = 1;
      let previous = card.createdAt.getTime();
      for (const entry of card.movements) {
        const timestamp = entry.createdAt.getTime();
        assert.ok(timestamp > previous && timestamp <= now.getTime());
        assert.ok(timestamp >= now.getTime() - 60 * day);
        days.add(entry.createdAt.toISOString().slice(0, 10));
        assert.equal(entry.businessId, business.id);
        assert.equal(entry.customerId, card.id);
        assert.equal(entry.rewardCycle, cycle);
        if (entry.type === 'REDEEM') {
          assert.equal(entry.stampDelta, -business.stampsRequired);
          assert.ok(balance >= business.stampsRequired);
          cycle++;
          redemptions++;
        } else {
          assert.equal(entry.stampDelta, 1);
        }
        balance += entry.stampDelta;
        previous = timestamp;
      }
      assert.equal(card.stampBalance, balance, card.cardCode);
      assert.equal(card.rewardCycle, cycle, card.cardCode);
    }
    assert.ok(redemptions > 0);
    assert.ok(days.size >= 15);
  }
});

test('running the seed again preserves all IDs, timestamps and later customer activity', async () => {
  const card = await db.customer.findFirstOrThrow({
    where: { cardCode: 'BRU-004', business: { slug: 'bruma-coffee' } },
  });
  const { businessId, id: customerId } = card;
  await db.$transaction([
    db.customer.update({
      where: { businessId_id: { businessId, id: customerId } },
      data: { stampBalance: { increment: 1 } },
    }),
    db.movement.create({
      data: {
        businessId,
        customerId,
        type: 'STAMP',
        stampDelta: 1,
        rewardCycle: card.rewardCycle,
        createdAt: now,
      },
    }),
  ]);
  const before = await snapshot();
  await seedDemo(db, new Date(now.getTime() + day));
  assert.deepEqual(await snapshot(), before);
});
