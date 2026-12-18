import type { NextRequest } from 'next/server';
import { businessSession } from '../demo/session';
import { changeCard } from '../loyalty/transactions';
import { ApiError, customerId, handle, json, jsonBody } from './http';

async function readAction(request: NextRequest, type: 'STAMP' | 'REDEEM') {
  if (type === 'STAMP') {
    await jsonBody(request, []);
    return { type } as const;
  }
  const { expectedCycle } = await jsonBody(request, ['expectedCycle']);
  if (
    typeof expectedCycle !== 'number' ||
    !Number.isInteger(expectedCycle) ||
    expectedCycle < 1 ||
    expectedCycle > 2_147_483_647
  ) {
    throw new ApiError(400, 'INVALID_CYCLE');
  }
  return { type, expectedCycle } as const;
}

export function cardAction(
  request: NextRequest,
  params: Promise<{ customerId: string }>,
  type: 'STAMP' | 'REDEEM',
) {
  return handle(request, async () => {
    const { businessId } = businessSession(request);
    const id = customerId((await params).customerId);
    const action = await readAction(request, type);
    const result = await changeCard(businessId, id, action);
    if (!result.ok) {
      const status = result.reason === 'CUSTOMER_NOT_FOUND' ? 404 : 409;
      throw new ApiError(status, result.reason);
    }
    return json({ card: result.card, movement: result.movement }, 201);
  });
}
