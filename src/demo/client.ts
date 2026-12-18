export class RequestError extends Error {
  constructor(
    readonly status: number,
    code: string,
  ) {
    super(code);
  }
}

export async function request<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api' + path, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    signal,
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) throw new RequestError(response.status, result.error);
  return result;
}

export function startDemo(
  role: 'business' | 'customer',
  businessSlug: string,
  signal?: AbortSignal,
) {
  return request('/demo/session', { role, businessSlug }, signal);
}
