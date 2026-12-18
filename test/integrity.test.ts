import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { Client } from 'pg';
import { testDatabaseUrl } from './database';

const db = new Client({ connectionString: testDatabaseUrl() });
const cafe = randomUUID();
const salon = randomUUID();
const customer = randomUUID();

before(async () => {
  await db.connect();
});
after(async () => {
  await db.end();
});

beforeEach(async () => {
  await db.query('BEGIN');
  await db.query(
    `INSERT INTO businesses (id, slug, name, reward_name, stamps_required)
     VALUES ($1,'cafe','Cafe','Coffee',8), ($2,'salon','Salon','Haircut',5)`,
    [cafe, salon],
  );
  await db.query(
    `INSERT INTO customers (business_id, id, name, card_code)
     VALUES ($1, $2, 'Ana', 'CARD-001')`,
    [cafe, customer],
  );
});

afterEach(async () => {
  await db.query('ROLLBACK');
});

function record(
  type: 'STAMP' | 'REDEEM',
  delta: number,
  cycle = 1,
  businessId = cafe,
  customerId = customer,
) {
  return db.query(
    `INSERT INTO movements (business_id, customer_id, type, stamp_delta, reward_cycle)
                  VALUES ($1, $2, $3, $4, $5)`,
    [businessId, customerId, type, delta, cycle],
  );
}

test('new cards start at zero stamps in cycle one', async () => {
  const result = await db.query(
    'SELECT stamp_balance, reward_cycle FROM customers WHERE business_id=$1 AND id=$2',
    [cafe, customer],
  );
  assert.deepEqual(result.rows, [{ stamp_balance: 0, reward_cycle: 1 }]);
});

test('business slugs are unique', async () => {
  await assert.rejects(db.query("UPDATE businesses SET slug='cafe' WHERE id=$1", [salon]), {
    code: '23505',
  });
});

test('a reward must cost at least one stamp', async () => {
  await assert.rejects(db.query('UPDATE businesses SET stamps_required=0 WHERE id=$1', [cafe]), {
    code: '23514',
  });
});

test('a card code is unique inside a business but reusable in another one', async () => {
  const add = (businessId: string) =>
    db.query(
      `INSERT INTO customers (business_id,name,card_code) VALUES ($1, 'Other', 'CARD-001')`,
      [businessId],
    );
  await add(salon);
  await assert.rejects(add(cafe), { code: '23505' });
});

test('a customer must belong to an existing business', async () => {
  await assert.rejects(
    db.query('UPDATE customers SET business_id=$1 WHERE id=$2', [randomUUID(), customer]),
    { code: '23503' },
  );
});

test('a customer from another business cannot receive a movement, even via direct SQL', async () => {
  await assert.rejects(record('STAMP', 1, 1, salon), { code: '23503' });
});

test('balances may cover several rewards but must never become negative', async () => {
  await db.query('UPDATE customers SET stamp_balance=16 WHERE business_id=$1', [cafe]);
  await assert.rejects(
    db.query('UPDATE customers SET stamp_balance=-1 WHERE business_id=$1', [cafe]),
    { code: '23514' },
  );
});

test('customer cycles must be positive', async () => {
  await assert.rejects(
    db.query('UPDATE customers SET reward_cycle=0 WHERE business_id=$1', [cafe]),
    { code: '23514' },
  );
});

test('movement cycles must be positive', async () => {
  await assert.rejects(record('STAMP', 1, 0), { code: '23514' });
});

for (const [type, delta] of [
  ['STAMP', 0],
  ['STAMP', -1],
  ['STAMP', 2],
  ['REDEEM', 0],
  ['REDEEM', 1],
] as const) {
  test(`rejects ${type} with delta ${delta}`, async () => {
    await assert.rejects(record(type, delta), { code: '23514' });
  });
}

test('only one redemption per business, customer and cycle, with unlimited stamp entries', async () => {
  const other = randomUUID();
  await db.query(
    `INSERT INTO customers (business_id,id,name,card_code)
    VALUES ($1,$2,'Bruno','CARD-002'), ($3,$4,'Ana','CARD-001')`,
    [cafe, other, salon, customer],
  );
  await record('STAMP', 1);
  await record('STAMP', 1);
  await record('REDEEM', -8);
  await record('REDEEM', -8, 2);
  await record('REDEEM', -8, 1, cafe, other);
  await record('REDEEM', -5, 1, salon, customer);
  await assert.rejects(record('REDEEM', -8), {
    code: '23505',
    constraint: 'movements_one_redemption_per_cycle',
  });
});

for (const sql of [
  'UPDATE movements SET reward_cycle=2',
  'DELETE FROM movements',
  'TRUNCATE movements',
]) {
  test(`history is append-only for ${sql}`, async () => {
    await record('STAMP', 1);
    await assert.rejects(db.query(sql), { code: '23514' });
  });
}
