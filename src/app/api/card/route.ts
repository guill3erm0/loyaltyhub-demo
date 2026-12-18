import type { NextRequest } from 'next/server';
import { ApiError, handle, json } from '@/api/http';
import { customerSession } from '@/demo/session';
import { customerCard } from '@/loyalty/queries';

export function GET(request: NextRequest) {
  return handle(request, async () => {
    const { businessId, customerId } = customerSession(request);
    const result = await customerCard(businessId, customerId);
    if (!result) throw new ApiError(404, 'CUSTOMER_NOT_FOUND');
    return json(result);
  });
}
