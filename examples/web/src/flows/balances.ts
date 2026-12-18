import { run, write } from '../log';
import { client } from '../state';
import { action, field, row, screen } from '../ui';

const newKey = () => crypto.randomUUID().slice(0, 12);

export function balancesScreen(): HTMLElement {
  const productId = field('Product id, e.g. coins', 'coins');
  const amount = field('Amount', '1');
  const idempotencyKey = field('Idempotency key', newKey());

  return screen(
    '6. Balances',
    'Consumable products (coins, credits) add to a balance on the server. Spend with consumeBalance; the ' +
      'idempotency key names the action, so a retry after a network error does not spend twice. Granting needs a ' +
      'secret key, so it runs on your server, not here.',
    row(action('Get balances', () => run('getBalances()', () => client().getBalances()))),
    row(productId, amount, idempotencyKey),
    row(
      action('Consume', async () => {
        const value = Number(amount.value);
        if (!Number.isInteger(value) || value <= 0) {
          write('error', 'Amount must be a whole number above 0.');
          return;
        }
        const id = productId.value.trim();
        await run(`consumeBalance("${id}", ${value})`, () =>
          client().consumeBalance(id, { amount: value, idempotencyKey: idempotencyKey.value.trim() }),
        );
        idempotencyKey.value = newKey();
      }),
    ),
  );
}
