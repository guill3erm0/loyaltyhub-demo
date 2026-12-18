import { addStamp, redeemReward, type CardState } from '../src/loyalty/rules';
import type { DemoCard } from './fixtures';

const hour = 60 * 60 * 1000;
const day = 24 * hour;

export function makeHistory(card: DemoCard, cost: number, now: Date, index: number) {
  const actions = card.stampRuns.flatMap<'STAMP' | 'REDEEM'>((count, run) => {
    const stamps = Array<'STAMP'>(count).fill('STAMP');
    return run === 0 ? stamps : ['REDEEM', ...stamps];
  });

  // Stagger the demo visits and keep them within the last 60 days.
  const lastVisit = now.getTime() - (1 + index * 7) * hour;
  const opened = actions.length ? now.getTime() - (59 - index) * day : lastVisit;
  const interval = (lastVisit - opened) / Math.max(1, actions.length);
  let state: CardState = { stampBalance: 0, rewardCycle: 1 };

  const movements = actions.map((action, position) => {
    const result =
      action === 'STAMP'
        ? addStamp(state)
        : redeemReward(state, { stampsRequired: cost, expectedCycle: state.rewardCycle });
    if (!result.ok) throw new Error(`${card.cardCode}: ${result.reason}`);

    state = result.card;
    const createdAt = new Date(opened + interval * (position + 1));
    return { ...result.movement, createdAt };
  });

  const customer = {
    name: card.name,
    cardCode: card.cardCode,
    createdAt: new Date(opened),
    ...state,
  };
  return { customer, movements };
}

export function demoStart(now: Date) {
  return new Date(now.getTime() - 60 * day);
}
