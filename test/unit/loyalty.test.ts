import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addStamp, redeemReward, rewardProgress } from '../../src/loyalty/rules';

function card(stampBalance: number, rewardCycle = 1) {
  return Object.freeze({ stampBalance, rewardCycle });
}

const coffee = Object.freeze({ stampsRequired: 8, expectedCycle: 1 });

test('the first stamp adds one and records the current cycle', () => {
  assert.deepEqual(addStamp(card(0)), {
    ok: true,
    card: card(1),
    movement: { type: 'STAMP', stampDelta: 1, rewardCycle: 1 },
  });
});

test('earning a reward keeps the cycle open and allows more stamps', () => {
  const ready = addStamp(card(7, 3));
  assert.deepEqual(ready.card, card(8, 3));
  assert.deepEqual(addStamp(ready.card), {
    ok: true,
    card: card(9, 3),
    movement: { type: 'STAMP', stampDelta: 1, rewardCycle: 3 },
  });
});

test('progress uses the business cost and counts whole rewards', () => {
  assert.deepEqual(rewardProgress(card(0), 5), { availableRewards: 0, stampsNeeded: 5 });
  assert.deepEqual(rewardProgress(card(7), 8), { availableRewards: 0, stampsNeeded: 1 });
  assert.deepEqual(rewardProgress(card(7), 5), { availableRewards: 1, stampsNeeded: 0 });
  assert.deepEqual(rewardProgress(card(17), 8), { availableRewards: 2, stampsNeeded: 0 });
});

test('an empty card or a card one short cannot redeem or produce a movement', () => {
  for (const balance of [0, 7]) {
    assert.deepEqual(redeemReward(card(balance), coffee), {
      ok: false,
      reason: 'INSUFFICIENT_STAMPS',
    });
  }
});

test('exact cost closes the current cycle and the next stamp belongs to the new cycle', () => {
  const result = redeemReward(card(8), coffee);
  assert.deepEqual(result, {
    ok: true,
    card: card(0, 2),
    movement: { type: 'REDEEM', stampDelta: -8, rewardCycle: 1 },
  });
  assert.ok(result.ok);
  assert.deepEqual(addStamp(result.card).movement, {
    type: 'STAMP',
    stampDelta: 1,
    rewardCycle: 2,
  });
});

test('the salon takes exactly five stamps and carries the surplus forward', () => {
  const request = { stampsRequired: 5, expectedCycle: 4 };
  assert.deepEqual(redeemReward(card(6, 4), request), {
    ok: true,
    card: card(1, 5),
    movement: { type: 'REDEEM', stampDelta: -5, rewardCycle: 4 },
  });
});

test('BRU-005 can redeem twice only when the second request targets the next cycle', () => {
  const first = redeemReward(card(16), coffee);
  assert.ok(first.ok);
  assert.deepEqual(first.card, card(8, 2));
  assert.deepEqual(redeemReward(first.card, coffee), { ok: false, reason: 'CYCLE_MISMATCH' });
  assert.deepEqual(redeemReward(first.card, { ...coffee, expectedCycle: 2 }), {
    ok: true,
    card: card(0, 3),
    movement: { type: 'REDEEM', stampDelta: -8, rewardCycle: 2 },
  });
});

test('a cycle mismatch takes priority over balance and cannot skip a cycle', () => {
  const mismatch = { ok: false, reason: 'CYCLE_MISMATCH' };
  assert.deepEqual(redeemReward(card(0, 2), coffee), mismatch);
  assert.deepEqual(redeemReward(card(8), { ...coffee, expectedCycle: 2 }), mismatch);
});

test('the same frozen inputs produce the same change every time', () => {
  const state = card(8);
  assert.deepEqual(addStamp(state), addStamp(state));
  assert.deepEqual(redeemReward(state, coffee), redeemReward(state, coffee));
  assert.deepEqual(state, card(8));
});

test('invalid balances and cycles are rejected before calculating changes', () => {
  for (const state of [
    card(-1),
    card(1.5),
    card(NaN),
    card(8, 0),
    card(8, 1.5),
    card(8, Infinity),
  ]) {
    assert.throws(() => addStamp(state), RangeError);
    assert.throws(() => rewardProgress(state, 8), RangeError);
    assert.throws(() => redeemReward(state, coffee), RangeError);
  }
});

test('reward costs and expected cycles must be positive integers', () => {
  for (const value of [0, -1, 0.5, NaN, Infinity, 2_147_483_648]) {
    assert.throws(() => rewardProgress(card(8), value), RangeError);
    assert.throws(() => redeemReward(card(8), { ...coffee, stampsRequired: value }), RangeError);
    assert.throws(() => redeemReward(card(8), { ...coffee, expectedCycle: value }), RangeError);
  }
});

test('a change must fit the integer range of the card fields', () => {
  const max = 2_147_483_647;
  assert.throws(() => addStamp(card(max)), RangeError);
  assert.throws(() => redeemReward(card(8, max), { ...coffee, expectedCycle: max }), RangeError);
  assert.deepEqual(addStamp(card(max - 1, max)).card, card(max, max));
});
