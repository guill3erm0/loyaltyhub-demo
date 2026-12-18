import { database } from '../database/server';
import { rewardProgress, type CardState } from './rules';

const businessFields = { slug: true, name: true, rewardName: true, stampsRequired: true } as const;
const cardFields = {
  id: true,
  name: true,
  cardCode: true,
  stampBalance: true,
  rewardCycle: true,
} as const;
const movementFields = {
  id: true,
  customerId: true,
  type: true,
  stampDelta: true,
  rewardCycle: true,
  createdAt: true,
} as const;
const newestFirst = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];

function withProgress<T extends CardState>(card: T, cost: number) {
  return { ...card, ...rewardProgress(card, cost) };
}

export async function listCustomers(businessId: string) {
  const result = await database().business.findUnique({
    where: { id: businessId },
    select: { ...businessFields, customers: { select: cardFields, orderBy: { cardCode: 'asc' } } },
  });
  if (!result) return null;
  const { customers, ...business } = result;
  return {
    business,
    customers: customers.map((card) => withProgress(card, business.stampsRequired)),
  };
}

export async function listMovements(businessId: string) {
  return database().movement.findMany({
    where: { businessId },
    orderBy: newestFirst,
    select: { ...movementFields, customer: { select: { name: true, cardCode: true } } },
  });
}

export async function customerDetails(businessId: string, customerId: string) {
  const result = await database().customer.findUnique({
    where: { businessId_id: { businessId, id: customerId } },
    select: {
      ...cardFields,
      business: { select: businessFields },
      movements: { select: movementFields, orderBy: newestFirst },
    },
  });
  if (!result) return null;
  const { movements, business, ...card } = result;
  return { business, customer: withProgress(card, business.stampsRequired), movements };
}

export async function customerCard(businessId: string, customerId: string) {
  const result = await database().customer.findUnique({
    where: { businessId_id: { businessId, id: customerId } },
    select: {
      name: true,
      cardCode: true,
      stampBalance: true,
      rewardCycle: true,
      business: { select: businessFields },
    },
  });
  if (!result) return null;
  const { business, ...card } = result;
  return { business, card: withProgress(card, business.stampsRequired) };
}
