import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeHistory } from '../../prisma/history';

const now = new Date('2027-01-11T12:00:00Z');
const card = { cardCode: 'TEST-001', name: 'Ada' };

test('a surplus stamp carries over and pays for a later redemption in the demo history', () => {
  const { customer, movements } = makeHistory({ ...card, stampRuns: [6, 4, 0] }, 5, now, 0);

  assert.equal(customer.stampBalance, 0);
  assert.equal(customer.rewardCycle, 3);
  assert.deepEqual(
    movements.filter((m) => m.type === 'REDEEM').map((m) => [m.stampDelta, m.rewardCycle]),
    [
      [-5, 1],
      [-5, 2],
    ],
  );
});

test('a demo customer cannot spend stamps from a future visit', () => {
  assert.throws(() => makeHistory({ ...card, stampRuns: [4, 1] }, 5, now, 0), /TEST-001/);
});

test('the demo cannot generate a zero-cost redemption', () => {
  assert.throws(() => makeHistory({ ...card, stampRuns: [1, 0] }, 0, now, 0), RangeError);
});
