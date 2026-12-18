import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { ApiError } from '../api/http';

type DemoScope =
  | { role: 'business'; businessId: string }
  | { role: 'customer'; businessId: string; customerId: string };

const cookieName = 'loyaltyhub_demo';
const lifetime = 60 * 60;

function signature(payload: string) {
  const secret = process.env.DEMO_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('A demo session key is required');
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

export function setSession(response: NextResponse, scope: DemoScope, request: NextRequest) {
  const expiresAt = Date.now() + lifetime * 1000;
  const payload = Buffer.from(JSON.stringify({ ...scope, expiresAt })).toString('base64url');
  const local = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(
    request.headers.get('host') ?? '',
  );
  response.cookies.set(cookieName, `${payload}.${signature(payload)}`, {
    httpOnly: true,
    sameSite: 'strict',
    secure: !local || request.nextUrl.protocol === 'https:',
    maxAge: lifetime,
    path: '/api',
  });
}

function readSession(request: NextRequest): DemoScope {
  const invalid = new ApiError(401, 'SESSION_REQUIRED');
  const [payload, mac, ...extra] = request.cookies.get(cookieName)?.value.split('.') ?? [];
  if (!payload || !mac || extra.length) throw invalid;
  const supplied = Buffer.from(mac);
  const expected = Buffer.from(signature(payload));
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) throw invalid;
  const session: DemoScope & { expiresAt: number } = JSON.parse(
    Buffer.from(payload, 'base64url').toString('utf8'),
  );
  if (session.expiresAt <= Date.now()) throw invalid;
  return session;
}

export function businessSession(request: NextRequest) {
  const scope = readSession(request);
  if (scope.role !== 'business') throw new ApiError(403, 'BUSINESS_REQUIRED');
  return scope;
}

export function customerSession(request: NextRequest) {
  const scope = readSession(request);
  if (scope.role !== 'customer') throw new ApiError(403, 'CUSTOMER_REQUIRED');
  return scope;
}
