import { vi } from 'vitest';

/**
 * A fetch double that lets a test say what each call returns. The client reads
 * `ok`, `status`, `headers.get('content-type')` and `json()`, so this reproduces
 * just that surface. Every response is JSON unless told otherwise.
 */
export interface FakeResponseSpec {
  status?: number;
  /** Body placed under the API's { success, data, error } envelope. */
  data?: unknown;
  /** Error message, for non-2xx responses. */
  error?: string;
  /** Send a raw body instead of the envelope (for bare-array style responses). */
  raw?: unknown;
  /** Omit the content-type so the client treats the body as absent. */
  noJson?: boolean;
}

export function fakeResponse(spec: FakeResponseSpec) {
  const status = spec.status ?? 200;
  const ok = status >= 200 && status < 300;

  const body =
    spec.raw !== undefined
      ? spec.raw
      : ok
        ? { success: true, data: spec.data }
        : { success: false, error: spec.error ?? 'error' };

  return {
    ok,
    status,
    headers: {
      get: (h: string) =>
        h.toLowerCase() === 'content-type' && !spec.noJson
          ? 'application/json'
          : null,
    },
    json: async () => body,
  } as unknown as Response;
}

/**
 * Returns a fetch mock that replies to each call in turn from `specs`, or repeats
 * the last one. Records calls on `.mock` for assertions on URL, method, headers.
 */
export function sequenceFetch(...specs: FakeResponseSpec[]) {
  let i = 0;
  return vi.fn(async () => {
    const spec = specs[Math.min(i, specs.length - 1)];
    i += 1;
    return fakeResponse(spec);
  }) as unknown as typeof fetch;
}

/** A fetch that routes by URL substring, so order does not matter. */
export function routeFetch(routes: Record<string, FakeResponseSpec>) {
  return vi.fn(async (url: string) => {
    for (const [fragment, spec] of Object.entries(routes)) {
      if (url.includes(fragment)) return fakeResponse(spec);
    }
    return fakeResponse({ status: 404, error: 'no route' });
  }) as unknown as typeof fetch;
}

export const IDENTIFY_RESPONSE = {
  customerId: 'cus_1',
  externalId: 'user_1',
  token: 'tok_abc',
  expiresAt: '2999-01-01T00:00:00Z',
  isNewCustomer: true,
};
