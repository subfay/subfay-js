import { run } from '../log';
import { client, state } from '../state';
import { action, field, row, screen } from '../ui';

export function identifyScreen(): HTMLElement {
  const userId = field('Your user id, e.g. user-42');
  const email = field('Email (optional)');

  return screen(
    '2. Identify',
    'Pass your own user id after sign-in. Subfay links it to a customer and returns a short-lived token for the ' +
      'customer calls (entitlements, balances). The same id in your mobile app is the same customer.',
    row(userId, email),
    row(
      action('Identify', async () => {
        const result = await run('identify()', () =>
          client().identify({ externalId: userId.value.trim(), email: email.value.trim() || undefined }),
        );
        if (result) {
          state.appUserId = result.externalId;
          state.customerId = result.customerId;
        }
      }),
      action('Customer profile', () => run('getCustomer()', () => client().getCustomer())),
      action('Log out', async () => {
        await run('logout()', () => client().logout());
        state.appUserId = null;
        state.customerId = null;
      }),
    ),
  );
}
