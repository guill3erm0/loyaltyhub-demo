import type { NextRequest } from 'next/server';
import { handle, json } from '@/api/http';
import { businessSession } from '@/demo/session';
import { listMovements } from '@/loyalty/queries';

export function GET(request: NextRequest) {
  return handle(request, async () => {
    const { businessId } = businessSession(request);
    const movements = await listMovements(businessId);
    return json({ movements });
  });
}
