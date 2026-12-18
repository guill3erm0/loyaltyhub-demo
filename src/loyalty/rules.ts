export interface CardState {
  readonly stampBalance: number;
  readonly rewardCycle: number;
}

interface Redemption {
  readonly stampsRequired: number;
  readonly expectedCycle: number;
}

// Card fields and reward costs are stored as signed 32-bit integers.
const maxInt = 2_147_483_647;

function checkInteger(field: string, value: number, minimum: 0 | 1) {
  if (!Number.isInteger(value) || value < minimum || value > maxInt) {
    throw new RangeError(`${field} must be an integer between ${minimum} and ${maxInt}`);
  }
}

function checkCard(card: CardState) {
  checkInteger('stampBalance', card.stampBalance, 0);
  checkInteger('rewardCycle', card.rewardCycle, 1);
}

export function addStamp(card: CardState) {
  checkCard(card);
  const stampBalance = card.stampBalance + 1;
  checkInteger('stampBalance', stampBalance, 0);
  const { rewardCycle } = card;
  return {
    ok: true,
    card: { stampBalance, rewardCycle },
    movement: { type: 'STAMP', stampDelta: 1, rewardCycle },
  } as const;
}

export function rewardProgress(card: CardState, stampsRequired: number) {
  checkCard(card);
  checkInteger('stampsRequired', stampsRequired, 1);
  return {
    availableRewards: Math.floor(card.stampBalance / stampsRequired),
    stampsNeeded: Math.max(0, stampsRequired - card.stampBalance),
  };
}

export function redeemReward(card: CardState, request: Redemption) {
  const { stampsRequired, expectedCycle } = request;
  checkInteger('expectedCycle', expectedCycle, 1);
  const { availableRewards } = rewardProgress(card, stampsRequired);

  // A retry for an old cycle must never spend a second earned reward.
  if (expectedCycle !== card.rewardCycle) {
    return { ok: false, reason: 'CYCLE_MISMATCH' } as const;
  }
  if (availableRewards === 0) {
    return { ok: false, reason: 'INSUFFICIENT_STAMPS' } as const;
  }

  const nextCycle = card.rewardCycle + 1;
  checkInteger('rewardCycle', nextCycle, 1);
  return {
    ok: true,
    card: { stampBalance: card.stampBalance - stampsRequired, rewardCycle: nextCycle },
    movement: { type: 'REDEEM', stampDelta: -stampsRequired, rewardCycle: card.rewardCycle },
  } as const;
}
