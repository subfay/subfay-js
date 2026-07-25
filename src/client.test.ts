import { describe, it, expect, vi } from 'vitest';

import { SubfayClient } from './client';
import {
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
  InsufficientBalanceError,
  RateLimitError,
  NetworkError,
  TimeoutError,
} from './errors';
import {
  fakeResponse,
  sequenceFetch,
  routeFetch,
  IDENTIFY_RESPONSE,
} from './test-helpers';

const PK = 'pk_live_test';
const SK = 'sk_live_test';

function client(fetchImpl: typeof fetch, apiKey = PK) {
  return new SubfayClient({ apiKey, baseUrl: 'https://api.test', fetch: fetchImpl });
}

/** Identifies first so authenticated calls have a token, returns the client. */
async function identified(fetchImpl: typeof fetch, apiKey = PK) {
  const c = client(fetchImpl, apiKey);
  await c.identify({ externalId: 'user_1' });
  return c;
}

describe('construction', () => {
  it('requires an api key', () => {
    expect(() => new SubfayClient({ apiKey: '' })).toThrow();
  });

  it('defaults to the Subfay production host', async () => {
    // Regression: the default used to be api.inappplatform.com, which does not
    // resolve, so anyone omitting baseUrl talked to nothing.
    const fetchImpl = sequenceFetch({ data: IDENTIFY_RESPONSE });
    const c = new SubfayClient({ apiKey: PK, fetch: fetchImpl });
    await c.identify({ externalId: 'user_1' });

    const [url] = (fetchImpl as any).mock.calls[0];
    expect(url).toBe('https://api.subfay.com/customers/identify');
  });
});

describe('identify', () => {
  it('returns the flat identity the endpoint actually sends', async () => {
    // Regression: the client assumed a nested { customer } and read
    // response.customer, which was always undefined.
    const c = client(sequenceFetch({ data: IDENTIFY_RESPONSE }));
    const result = await c.identify({ externalId: 'user_1' });

    expect(result.customerId).toBe('cus_1');
    expect(result.externalId).toBe('user_1');
    expect(result.token).toBe('tok_abc');
    expect(result.isNewCustomer).toBe(true);
  });

  it('sends the api key and no bearer token', async () => {
    const fetchImpl = sequenceFetch({ data: IDENTIFY_RESPONSE });
    await client(fetchImpl).identify({ externalId: 'user_1' });

    const [, init] = (fetchImpl as any).mock.calls[0];
    expect(init.headers['X-API-Key']).toBe(PK);
    expect(init.headers['Authorization']).toBeUndefined();
  });

  it('stores the token so later calls are authenticated', async () => {
    const c = client(
      routeFetch({
        '/customers/identify': { data: IDENTIFY_RESPONSE },
        '/customers/me': { data: { id: 'cus_1', primaryExternalId: 'user_1' } },
      })
    );
    await c.identify({ externalId: 'user_1' });
    expect(c.getToken()).toBe('tok_abc');
    expect(c.isTokenValid()).toBe(true);
  });

  it('does not treat the identity as a full profile', async () => {
    // identify() returns an identity; the profile requires getCustomer().
    const c = client(sequenceFetch({ data: IDENTIFY_RESPONSE }));
    await c.identify({ externalId: 'user_1' });
    expect(c.getCachedCustomer()).toBeNull();
  });
});

describe('entitlements', () => {
  it('normalises the bare array the endpoint returns', async () => {
    // Regression: the endpoint returns a bare array, but the client typed it as
    // the wrapper object and read .entitlements off the array (undefined),
    // so hasEntitlement threw.
    const c = await identified(
      routeFetch({
        '/customers/identify': { data: IDENTIFY_RESPONSE },
        '/customers/me/entitlements': {
          raw: [
            { id: 'e1', key: 'premium', isActive: true },
            { id: 'e2', key: 'pro', isActive: true },
          ],
        },
      })
    );

    const result = await c.getEntitlements();
    expect(result.entitlements.map((e) => e.key)).toEqual(['premium', 'pro']);
  });

  it('still accepts the wrapper object if the envelope is ever normalised', async () => {
    const c = await identified(
      routeFetch({
        '/customers/identify': { data: IDENTIFY_RESPONSE },
        '/customers/me/entitlements': {
          data: { customerId: 'cus_1', entitlements: [{ id: 'e1', key: 'premium', isActive: true }] },
        },
      })
    );
    const result = await c.getEntitlements();
    expect(result.entitlements).toHaveLength(1);
  });

  it('hasEntitlement is true only for an active matching key', async () => {
    const c = await identified(
      routeFetch({
        '/customers/identify': { data: IDENTIFY_RESPONSE },
        '/customers/me/entitlements': {
          raw: [
            { id: 'e1', key: 'premium', isActive: true },
            { id: 'e2', key: 'lapsed', isActive: false },
          ],
        },
      })
    );
    expect(await c.hasEntitlement('premium')).toBe(true);
    expect(await c.hasEntitlement('lapsed')).toBe(false);
    expect(await c.hasEntitlement('never')).toBe(false);
  });
});

describe('balances', () => {
  it('consume works with a publishable key', async () => {
    // Regression: consumeBalance used to require a server key, which made it
    // unusable from the client apps it exists for. The API only gates grant.
    const c = await identified(
      routeFetch({
        '/customers/identify': { data: IDENTIFY_RESPONSE },
        '/consume': { data: { success: true, previousBalance: 100, newBalance: 70 } },
      })
    );

    const result = await c.consumeBalance('coins', { amount: 30, idempotencyKey: 'k1' });
    expect(result.newBalance).toBe(70);
  });

  it('grant refuses a publishable key before making a request', async () => {
    const fetchImpl = sequenceFetch({ data: IDENTIFY_RESPONSE });
    const c = await identified(fetchImpl, PK);
    const callsBefore = (fetchImpl as any).mock.calls.length;

    await expect(
      c.grantBalance('coins', { amount: 10, idempotencyKey: 'k1' })
    ).rejects.toBeInstanceOf(AuthorizationError);

    // The rejection happens client-side; no network call is made.
    expect((fetchImpl as any).mock.calls.length).toBe(callsBefore);
  });

  it('grant works with a server key', async () => {
    const c = await identified(
      routeFetch({
        '/customers/identify': { data: IDENTIFY_RESPONSE },
        '/grant': { data: { success: true, previousBalance: 0, newBalance: 100 } },
      }),
      SK
    );
    const result = await c.grantBalance('coins', { amount: 100, idempotencyKey: 'k1' });
    expect(result.newBalance).toBe(100);
  });

  it('getBalance returns null when the product has no balance', async () => {
    const c = await identified(
      routeFetch({
        '/customers/identify': { data: IDENTIFY_RESPONSE },
        '/customers/me/balances': { data: [] },
      })
    );
    expect(await c.getBalance('coins')).toBeNull();
  });

  it('rejects a non-positive consume amount before any request', async () => {
    const fetchImpl = sequenceFetch({ data: IDENTIFY_RESPONSE });
    const c = await identified(fetchImpl);
    await expect(
      c.consumeBalance('coins', { amount: 0, idempotencyKey: 'k1' })
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('authentication guard', () => {
  it('refuses authenticated calls before identify', async () => {
    const c = client(sequenceFetch({ data: [] }));
    await expect(c.getBalances()).rejects.toBeInstanceOf(AuthenticationError);
  });

  it('treats an expired token as unauthenticated', async () => {
    const c = client(
      sequenceFetch({
        data: { ...IDENTIFY_RESPONSE, expiresAt: '2000-01-01T00:00:00Z' },
      })
    );
    await c.identify({ externalId: 'user_1' });
    expect(c.isTokenValid()).toBe(false);
    await expect(c.getBalances()).rejects.toBeInstanceOf(AuthenticationError);
  });
});

describe('error mapping', () => {
  const cases: Array<[number, string, unknown]> = [
    [401, 'nope', AuthenticationError],
    [403, 'nope', AuthorizationError],
    [404, 'missing', NotFoundError],
    [400, 'bad input', ValidationError],
    [429, 'slow down', RateLimitError],
  ];

  for (const [status, message, type] of cases) {
    it(`maps HTTP ${status} to ${(type as any).name}`, async () => {
      const c = await identified(
        routeFetch({
          '/customers/identify': { data: IDENTIFY_RESPONSE },
          '/customers/me/balances': { status, error: message },
        })
      );
      await expect(c.getBalances()).rejects.toBeInstanceOf(type as any);
    });
  }

  it('maps a 400 insufficient-balance to InsufficientBalanceError', async () => {
    const c = await identified(
      routeFetch({
        '/customers/identify': { data: IDENTIFY_RESPONSE },
        '/consume': { status: 400, error: 'Insufficient balance. Current: 0, Requested: 30' },
      })
    );
    await expect(
      c.consumeBalance('coins', { amount: 30, idempotencyKey: 'k1' })
    ).rejects.toBeInstanceOf(InsufficientBalanceError);
  });

  it('wraps a fetch failure as NetworkError', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    const c = client(fetchImpl);
    await expect(c.identify({ externalId: 'user_1' })).rejects.toBeInstanceOf(NetworkError);
  });

  it('maps an abort to TimeoutError', async () => {
    const fetchImpl = vi.fn(async () => {
      const err = new Error('aborted');
      err.name = 'AbortError';
      throw err;
    }) as unknown as typeof fetch;
    const c = client(fetchImpl);
    await expect(c.identify({ externalId: 'user_1' })).rejects.toBeInstanceOf(TimeoutError);
  });
});

describe('envelope handling', () => {
  it('unwraps the { success, data } envelope', async () => {
    const c = await identified(
      routeFetch({
        '/customers/identify': { data: IDENTIFY_RESPONSE },
        '/customers/me/balances': {
          data: [{ id: 'b1', customerId: 'cus_1', productId: 'coins', balance: 42, updatedAt: 'x' }],
        },
      })
    );
    const balances = await c.getBalances();
    expect(balances[0]?.balance).toBe(42);
  });
});

describe('purchase validation', () => {
  const VALID = {
    isValid: true,
    activeEntitlements: [
      { id: 'e1', key: 'pro', isActive: true, expiresAt: '2999-01-01T00:00:00Z' },
    ],
    expirationDates: { pro: '2999-01-01T00:00:00Z' },
  };

  it('posts the transaction to the validate endpoint', async () => {
    const fetchImpl = sequenceFetch({ data: VALID });
    const c = client(fetchImpl);

    const result = await c.validatePurchase({
      platform: 'ios',
      transactionId: '2000000900000001',
      appUserId: 'user_1',
    });

    expect(result.isValid).toBe(true);
    expect(result.activeEntitlements[0]?.key).toBe('pro');

    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toContain('/iap/validate');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toMatchObject({
      platform: 'ios',
      transactionId: '2000000900000001',
      appUserId: 'user_1',
    });
  });

  /**
   * The purchase happens before the user is necessarily identified, so this call
   * authenticates with the API key rather than a customer token.
   */
  it('authenticates with the api key, without a prior identify', async () => {
    const fetchImpl = sequenceFetch({ data: VALID });
    const c = client(fetchImpl);

    await c.validatePurchase({
      platform: 'ios',
      transactionId: '2000000900000001',
      appUserId: 'user_1',
    });

    const [, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(init.headers['X-API-Key']).toBe(PK);
  });

  it('rejects a call that carries neither a transaction nor a receipt', async () => {
    const fetchImpl = sequenceFetch({ data: VALID });
    const c = client(fetchImpl);

    await expect(
      c.validatePurchase({ platform: 'ios', appUserId: 'user_1' })
    ).rejects.toBeInstanceOf(ValidationError);

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  /**
   * A transaction the store refuses must surface as a failed validation the app
   * can act on, not a thrown error, so the caller can tell "not entitled" apart
   * from "the request broke".
   *
   * This mirrors the real endpoint, confirmed against the live API: once the
   * call is authenticated and well-formed, a rejected purchase comes back as
   * 200 with { isValid: false, errorMessage } in the body — not a 4xx. The
   * backend returned 400 here originally, which made this path throw; that is
   * fixed on the server, and the shape below is the one it now sends.
   */
  it('returns the failure body when the store rejects the transaction', async () => {
    const c = client(
      sequenceFetch({
        data: {
          isValid: false,
          activeEntitlements: [],
          expirationDates: {},
          errorMessage: 'Transaction not found or invalid',
        },
      })
    );

    const result = await c.validatePurchase({
      platform: 'ios',
      transactionId: '1',
      appUserId: 'user_1',
    });

    expect(result.isValid).toBe(false);
    expect(result.errorMessage).toContain('not found');
  });

  /**
   * Auth is a different failure class from a rejected purchase: a bad key means
   * the request never got to a verdict, so it must throw rather than look like
   * an unverified transaction.
   */
  it('throws on a rejected key rather than reporting isValid:false', async () => {
    const c = client(sequenceFetch({ status: 401, error: 'Invalid or missing API Key' }));

    await expect(
      c.validatePurchase({ platform: 'ios', transactionId: '1', appUserId: 'user_1' })
    ).rejects.toBeInstanceOf(AuthenticationError);
  });
});
