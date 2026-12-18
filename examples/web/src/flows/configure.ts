import { SubfayClient } from '@subfay/sdk';
import { run, write } from '../log';
import { state } from '../state';
import { action, field, row, screen } from '../ui';

export function configureScreen(onConfigured: () => void): HTMLElement {
  const key = field('pk_test_…', import.meta.env.VITE_SUBFAY_API_KEY ?? '');
  const baseUrl = field('Base URL (empty = Subfay API)', import.meta.env.VITE_SUBFAY_BASE_URL ?? '');

  return screen(
    '1. Configure',
    'Create one client with your publishable key (pk_test_ for Sandbox, pk_live_ for Production). ' +
      'A web page is public, so never put an sk_ key here: secret keys belong on your server.',
    row(key),
    row(baseUrl),
    row(
      action('Configure', async () => {
        const apiKey = key.value.trim();
        if (!apiKey.startsWith('pk_')) {
          write('error', 'Use a publishable key (pk_…). An sk_ key in a browser is visible to anyone.');
          return;
        }
        const created = await run(`new SubfayClient({ apiKey: "${apiKey.slice(0, 12)}…" })`, () =>
          new SubfayClient({ apiKey, baseUrl: baseUrl.value.trim() || undefined }),
        );
        if (!created) return;
        state.client = created;
        state.appUserId = null;
        state.customerId = null;
        created.on('entitlements:updated', (event) => write('info', 'event entitlements:updated', event.data));
        created.on('customer:identified', (event) => write('info', 'event customer:identified', event.data));
        onConfigured();
      }),
    ),
  );
}
