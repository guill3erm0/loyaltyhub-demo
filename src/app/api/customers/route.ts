import type { NextRequest } from 'next/server';
import { ApiError, handle, json } from '@/api/http';
import { businessSession } from '@/demo/session';
import { listCustomers } from '@/loyalty/queries';

export function GET(request: NextRequest) {
  return handle(request, async () => {
    const { businessId } = businessSession(request);
    const result = await listCustomers(businessId);
    if (!result) throw new ApiError(404, 'BUSINESS_NOT_FOUND');
    return json(result);
  });
}
