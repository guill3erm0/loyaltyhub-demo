import { request, RequestError, startDemo } from '@/demo/client';
import { demoShop } from '@/demo/shops';
import type { listCustomers, listMovements } from '@/loyalty/queries';

type Directory = NonNullable<Awaited<ReturnType<typeof listCustomers>>>;
type RecordEntry = Awaited<ReturnType<typeof listMovements>>[number];

export type Movement = Omit<RecordEntry, 'createdAt'> & { createdAt: string };
export type Customer = Directory['customers'][number];
export type Business = Directory['business'];
export type Panel = Directory & { movements: Movement[] };
export type Action = 'stamps' | 'redemptions';

export async function readPanel(signal?: AbortSignal): Promise<Panel> {
  const directory = await request<Directory>('/customers', undefined, signal);
  const { movements } = await request<{ movements: Movement[] }>('/movements', undefined, signal);
  // A different tab may have switched the shared demo cookie between reads.
  const cards = new Map(directory.customers.map((card) => [card.id, card.cardCode]));
  if (movements.some((entry) => cards.get(entry.customerId) !== entry.customer.cardCode)) {
    throw new RequestError(409, 'SESSION_CHANGED');
  }
  return { ...directory, movements };
}

export async function openBusiness(businessSlug: string, signal?: AbortSignal) {
  await startDemo('business', businessSlug, signal);
  const panel = await readPanel(signal);
  if (panel.business.slug !== businessSlug) throw new RequestError(409, 'SESSION_CHANGED');
  return panel;
}

export async function resumeBusiness(signal: AbortSignal) {
  const requested = demoShop(new URLSearchParams(window.location.search).get('negocio'));
  if (requested) {
    const data = await openBusiness(requested.slug, signal);
    if (!signal.aborted) window.history.replaceState(null, '', window.location.pathname);
    return data;
  }
  try {
    return await readPanel(signal);
  } catch (error) {
    if (error instanceof RequestError && (error.status === 401 || error.status === 403)) {
      return openBusiness('bruma-coffee', signal);
    }
    throw error;
  }
}

export function recordVisit(customer: Customer, action: Action) {
  const body = action === 'redemptions' ? { expectedCycle: customer.rewardCycle } : {};
  return request(`/customers/${customer.id}/${action}`, body);
}
