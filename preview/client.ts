// Only the static build resolves @/demo/client here. Each tab owns its fictional data.
import { businesses } from '../prisma/fixtures';
import { makeHistory } from '../prisma/history';
import { RequestError } from '@/demo/request-error';
import { addStamp, redeemReward, rewardProgress } from '@/loyalty/rules';
import type { Customer, Movement, Panel } from '@/panel/api';

export { RequestError };

const key = 'loyaltyhub.preview.v1';
type Role = 'business' | 'customer';
type Visit = { role: Role; slug: string; panels: Record<string, Panel> };
let visit: Visit | undefined;

function seed(slug: string): Panel {
  const fixture = businesses.find((item) => item.slug === slug);
  if (!fixture) throw new RequestError(400, 'INVALID_DEMO');
  const { cards, ...business } = fixture;
  const now = new Date();
  const movements: Movement[] = [];
  const customers = cards.map((card, index) => {
    const history = makeHistory(card, business.stampsRequired, now, index);
    const { name, cardCode, stampBalance, rewardCycle } = history.customer;
    const customer = { name, cardCode };
    for (const [i, entry] of history.movements.entries()) {
      movements.push({
        ...entry,
        id: `${cardCode}-${i}`,
        customerId: cardCode,
        customer,
        createdAt: entry.createdAt.toISOString(),
      });
    }
    return {
      id: cardCode,
      ...customer,
      stampBalance,
      rewardCycle,
      ...rewardProgress(history.customer, business.stampsRequired),
    };
  });
  movements.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { business, customers, movements };
}

function restore(): Visit | undefined {
  if (visit) return visit;
  try {
    const saved = sessionStorage.getItem(key);
    if (saved) visit = JSON.parse(saved);
  } catch {
    // Private browsing may disable storage. In-memory actions still work.
  }
  return visit;
}

function persist(next: Visit | undefined) {
  visit = next;
  try {
    if (next) sessionStorage.setItem(key, JSON.stringify(next));
    else sessionStorage.removeItem(key);
  } catch {
    // Preserve the in-memory visit when the browser refuses storage.
  }
}

export function resetPreview() {
  persist(undefined);
}

export async function startDemo(role: Role, slug: string, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const panels = restore()?.panels ?? {};
  panels[slug] ??= seed(slug);
  persist({ role, slug, panels });
}

function change(panel: Panel, card: Customer, action: string, body: object) {
  const { stampsRequired } = panel.business;
  const result =
    action === 'stamps'
      ? addStamp(card)
      : redeemReward(card, {
          stampsRequired,
          expectedCycle: 'expectedCycle' in body ? Number(body.expectedCycle) : 0,
        });
  if (!result.ok) throw new RequestError(409, result.reason);
  const { name, cardCode, id } = card;
  Object.assign(card, result.card, rewardProgress(result.card, stampsRequired));
  panel.movements.unshift({
    ...result.movement,
    id: crypto.randomUUID(),
    customerId: id,
    customer: { name, cardCode },
    createdAt: new Date().toISOString(),
  });
  persist(visit);
}

function respond(path: string, body?: object) {
  const current = restore();
  const panel = current?.panels[current.slug];
  if (!current || !panel) throw new RequestError(401, 'SESSION_REQUIRED');
  const { business, customers, movements } = panel;
  if (current.role === 'customer') {
    if (path !== '/card' || body) throw new RequestError(403, 'BUSINESS_REQUIRED');
    return { business, card: customers[0] };
  }
  if (path === '/customers' && !body) return { business, customers };
  if (path === '/movements' && !body) return { movements };
  const match = /^\/customers\/([^/]+)\/(stamps|redemptions)$/.exec(path);
  const card = customers.find((item) => item.id === match?.[1]);
  if (!card || !match?.[2] || !body) throw new RequestError(404, 'CUSTOMER_NOT_FOUND');
  change(panel, card, match[2], body);
  return {};
}

export async function request<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  signal?.throwIfAborted();
  // Components keep a point-in-time balance and cycle, just like an HTTP response.
  return structuredClone(respond(path, body)) as T;
}
