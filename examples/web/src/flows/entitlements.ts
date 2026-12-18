import { run } from '../log';
import { client } from '../state';
import { action, field, row, screen } from '../ui';

export function entitlementsScreen(): HTMLElement {
  const key = field('Entitlement key, e.g. premium', 'premium');

  return screen(
    '3. Entitlements',
    "Subfay's server decides what the customer can access after checking each purchase with Apple or Google. " +
      'The page only reads the answer. For anything that matters (downloads, paid API calls) check again on your ' +
      'own server with a secret key; never trust a check made in the browser.',
    row(key, action('Has entitlement?', () => run(`hasEntitlement("${key.value.trim()}")`, () => client().hasEntitlement(key.value.trim())))),
    row(action('All entitlements', () => run('getEntitlements()', () => client().getEntitlements()))),
  );
}
