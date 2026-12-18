import type { PrismaClient } from '../src/generated/prisma/client';
import { businesses } from './fixtures';
import { demoStart, makeHistory } from './history';

export async function seedDemo(db: PrismaClient, now = new Date()) {
  await db.$transaction(async (tx) => {
    for (const { cards, ...settings } of businesses) {
      const business = await tx.business.upsert({
        where: { slug: settings.slug },
        create: { ...settings, createdAt: demoStart(now) },
        update: {},
      });
      if (
        business.stampsRequired !== settings.stampsRequired ||
        business.rewardName !== settings.rewardName
      ) {
        throw new Error(`Unexpected reward settings for ${settings.slug}`);
      }

      const histories = cards.map((card, index) =>
        makeHistory(card, settings.stampsRequired, now, index),
      );
      const businessId = business.id;
      const inserted = await tx.customer.createManyAndReturn({
        data: histories.map(({ customer }) => ({ ...customer, businessId })),
        skipDuplicates: true,
        select: { id: true, cardCode: true },
      });

      // Only new cards get demo history. A second seed leaves existing activity intact.
      const idsByCode = new Map(inserted.map(({ cardCode, id }) => [cardCode, id]));
      const entries = histories.flatMap(({ customer, movements }) => {
        const customerId = idsByCode.get(customer.cardCode);
        if (!customerId) return [];
        return movements.map((movement) => ({ ...movement, businessId, customerId }));
      });
      if (entries.length) await tx.movement.createMany({ data: entries });
    }
  });
}
