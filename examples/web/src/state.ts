import type { SubfayClient } from '@subfay/sdk';

/** The one client the screens share. Set by the Configure screen. */
export const state: { client: SubfayClient | null; appUserId: string | null; customerId: string | null } = {
  client: null,
  appUserId: null,
  customerId: null,
};

export function client(): SubfayClient {
  if (!state.client) throw new Error('Configure the SDK first (screen 1).');
  return state.client;
}
