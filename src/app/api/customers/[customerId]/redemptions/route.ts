import type { NextRequest } from 'next/server';
import { cardAction } from '@/api/card-action';

export function POST(
  request: NextRequest,
  context: RouteContext<'/api/customers/[customerId]/redemptions'>,
) {
  return cardAction(request, context.params, 'REDEEM');
}
