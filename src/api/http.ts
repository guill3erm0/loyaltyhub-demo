import { NextResponse, type NextRequest } from 'next/server';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    code: string,
  ) {
    super(code);
  }
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function handle(request: NextRequest, action: () => Promise<Response>) {
  try {
    if (request.nextUrl.search) throw new ApiError(400, 'UNEXPECTED_QUERY');
    if (request.method === 'POST') {
      const site = request.headers.get('sec-fetch-site');
      const origin = request.headers.get('origin');
      const host = request.headers.get('host');
      if (
        (site && site !== 'same-origin' && site !== 'none') ||
        (origin && origin !== `${request.nextUrl.protocol}//${host}`)
      ) {
        throw new ApiError(403, 'INVALID_ORIGIN');
      }
    }
    return await action();
  } catch (error) {
    if (error instanceof ApiError) return json({ error: error.message }, error.status);
    console.error(
      'LoyaltyHub request failed',
      error instanceof Error ? error.name : 'Unknown error',
    );
    return json({ error: 'INTERNAL_ERROR' }, 500);
  }
}

export async function jsonBody(
  request: NextRequest,
  fields: string[],
): Promise<Record<string, unknown>> {
  const type = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (type !== 'application/json') throw new ApiError(415, 'JSON_REQUIRED');
  const body: unknown = await request.json().catch(() => null);
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).length !== fields.length ||
    !fields.every((field) => Object.hasOwn(body, field))
  ) {
    throw new ApiError(400, 'INVALID_BODY');
  }
  return body as Record<string, unknown>;
}

export function customerId(value: string) {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value)) {
    throw new ApiError(400, 'INVALID_CUSTOMER_ID');
  }
  return value;
}
