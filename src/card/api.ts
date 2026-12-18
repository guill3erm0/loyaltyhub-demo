import type { customerCard } from '@/loyalty/queries';
import { request, RequestError, startDemo } from '@/demo/client';

export type CustomerPass = NonNullable<Awaited<ReturnType<typeof customerCard>>>;

export async function fetchCard(slug: string, signal: AbortSignal, startSession: boolean) {
  if (startSession) await startDemo('customer', slug, signal);
  const pass = await request<CustomerPass>('/card', undefined, signal);
  if (pass.business.slug !== slug) throw new RequestError(409, 'SESSION_CHANGED');
  return pass;
}
