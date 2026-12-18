import type { DemoCard } from './fixtures';

const hour = 60 * 60 * 1000;
const day = 24 * hour;

export function makeHistory(card: DemoCard, cost: number, now: Date, index: number) {
  const deltas = card.stampRuns.flatMap((count, run) => {
    const stamps = Array<number>(count).fill(1);
    return run === 0 ? stamps : [-cost, ...stamps];
  });

  // Stagger the demo visits and keep them within the last 60 days.
  const lastVisit = now.getTime() - (1 + index * 7) * hour;
  const opened = deltas.length ? now.getTime() - (59 - index) * day : lastVisit;
  const interval = (lastVisit - opened) / Math.max(1, deltas.length);
  let stampBalance = 0;
  let rewardCycle = 1;

  const movements = deltas.map((stampDelta, position) => {
    const type = stampDelta === 1 ? 'STAMP' : 'REDEEM';
    const createdAt = new Date(opened + interval * (position + 1));
    const movement = { type, stampDelta, rewardCycle, createdAt } as const;
    stampBalance += stampDelta;
    if (stampBalance < 0) throw new Error(`Insufficient stamps on ${card.cardCode}`);
    if (type === 'REDEEM') rewardCycle++;
    return movement;
  });

  const customer = {
    name: card.name,
    cardCode: card.cardCode,
    createdAt: new Date(opened),
    stampBalance,
    rewardCycle,
  };
  return { customer, movements };
}

export function demoStart(now: Date) {
  return new Date(now.getTime() - 60 * day);
}
