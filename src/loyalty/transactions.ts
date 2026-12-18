import { database } from '../database/server';
import { Prisma } from '../generated/prisma/client';
import { addStamp, redeemReward, rewardProgress, type CardState } from './rules';

type Action = { type: 'STAMP' } | { type: 'REDEEM'; expectedCycle: number };
type LockedCard = CardState & { stampsRequired: number };

async function lockCard(tx: Prisma.TransactionClient, businessId: string, customerId: string) {
  // Lock only this card. A waiting writer reads the committed balance and cycle.
  const cards = await tx.$queryRaw<LockedCard[]>`
    SELECT c.stamp_balance AS "stampBalance", c.reward_cycle AS "rewardCycle",
           b.stamps_required AS "stampsRequired"
      FROM customers c JOIN businesses b ON b.id = c.business_id
     WHERE c.business_id = ${businessId}::uuid AND c.id = ${customerId}::uuid
       FOR UPDATE OF c
  `;
  return cards[0];
}

export async function changeCard(businessId: string, customerId: string, action: Action) {
  try {
    return await database().$transaction(
      async (tx) => {
        const current = await lockCard(tx, businessId, customerId);
        if (!current) return { ok: false, reason: 'CUSTOMER_NOT_FOUND' } as const;

        const { stampsRequired } = current;
        const change =
          action.type === 'STAMP'
            ? addStamp(current)
            : redeemReward(current, { stampsRequired, expectedCycle: action.expectedCycle });
        if (!change.ok) return change;

        await tx.customer.update({
          where: {
            businessId_id: { businessId, id: customerId },
            rewardCycle: current.rewardCycle,
            stampBalance: current.stampBalance,
          },
          data: change.card,
          select: { id: true },
        });
        const movement = await tx.movement.create({
          data: { businessId, customerId, ...change.movement, createdAt: new Date() },
          select: {
            id: true,
            customerId: true,
            type: true,
            stampDelta: true,
            rewardCycle: true,
            createdAt: true,
          },
        });
        const card = { ...change.card, ...rewardProgress(change.card, stampsRequired) };
        return { ok: true, card, movement } as const;
      },
      { isolationLevel: 'ReadCommitted', timeout: 10000 },
    );
  } catch (error) {
    // Let Prisma roll back the debit before translating a duplicate redemption.
    if (
      action.type === 'REDEEM' &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return { ok: false, reason: 'CYCLE_MISMATCH' } as const;
    }
    if (error instanceof RangeError) return { ok: false, reason: 'CARD_LIMIT_REACHED' } as const;
    throw error;
  }
}
