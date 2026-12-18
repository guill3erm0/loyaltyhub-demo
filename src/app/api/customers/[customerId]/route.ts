import type { NextRequest } from 'next/server';
import { ApiError, handle, json, customerId } from '@/api/http';
import { businessSession } from '@/demo/session';
import { customerDetails } from '@/loyalty/queries';

export function GET(request: NextRequest, context: RouteContext<'/api/customers/[customerId]'>) {
  return handle(request, async () => {
    const { businessId } = businessSession(request);
    const params = await context.params;
    const result = await customerDetails(businessId, customerId(params.customerId));
    if (!result) throw new ApiError(404, 'CUSTOMER_NOT_FOUND');
    return json(result);
  });
}
