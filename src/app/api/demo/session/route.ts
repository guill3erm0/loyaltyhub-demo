import type { NextRequest } from 'next/server';
import { ApiError, handle, json, jsonBody } from '@/api/http';
import { database } from '@/database/server';
import { setSession } from '@/demo/session';

const demoCards = new Map([
  ['bruma-coffee', 'BRU-001'],
  ['studio-ambar', 'AMB-001'],
]);

export async function POST(request: NextRequest) {
  return handle(request, async () => {
    const { role, businessSlug } = await jsonBody(request, ['role', 'businessSlug']);
    if ((role !== 'business' && role !== 'customer') || typeof businessSlug !== 'string')
      throw new ApiError(400, 'INVALID_DEMO');
    const cardCode = demoCards.get(businessSlug);
    if (!cardCode) throw new ApiError(400, 'INVALID_DEMO');

    const business = await database().business.findUnique({
      where: { slug: businessSlug },
      select: { id: true, customers: { where: { cardCode }, select: { id: true } } },
    });
    if (!business) throw new ApiError(503, 'DEMO_UNAVAILABLE');
    const response = json({ role, businessSlug });
    const businessId = business.id;
    if (role === 'customer') {
      const card = business.customers[0];
      if (!card) throw new ApiError(503, 'DEMO_UNAVAILABLE');
      setSession(response, { role, businessId, customerId: card.id }, request);
    } else {
      setSession(response, { role, businessId }, request);
    }
    return response;
  });
}
