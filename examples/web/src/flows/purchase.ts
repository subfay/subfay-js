import { run, write } from '../log';
import { client, state } from '../state';
import { action, el, field, row, screen } from '../ui';

export function purchaseScreen(): HTMLElement {
  const platform = el('select', {}, el('option', { value: 'ios', textContent: 'App Store' }), el('option', { value: 'android', textContent: 'Google Play' }));
  const transactionId = field('App Store transaction id');
  const packageName = field('Android package name');
  const productId = field('Google product id');
  const token = field('Google purchase token');
  const androidRow = row(packageName, productId, token);
  const iosRow = row(transactionId);
  const toggle = () => {
    iosRow.hidden = platform.value !== 'ios';
    androidRow.hidden = platform.value !== 'android';
  };
  platform.addEventListener('change', toggle);
  toggle();

  return screen(
    '5. Check a purchase',
    'There is no store in a browser, so web pages do not buy. This screen sends a purchase made in your iOS or ' +
      'Android sandbox app to Subfay, which checks it with Apple or Google and grants the entitlements. Useful for ' +
      'testing your dashboard setup. In the apps, the mobile SDKs do this right after the store sheet.',
    row(platform),
    iosRow,
    androidRow,
    row(
      action('Validate', async () => {
        if (!state.appUserId) {
          write('error', 'Identify first (screen 2): the purchase is linked to that user.');
          return;
        }
        const request =
          platform.value === 'ios'
            ? { platform: 'ios' as const, transactionId: transactionId.value.trim(), appUserId: state.appUserId }
            : {
                platform: 'android' as const,
                receiptData: [packageName.value, productId.value, token.value].map((s) => s.trim()).join('|'),
                appUserId: state.appUserId,
              };
        await run('validatePurchase()', () => client().validatePurchase(request));
      }),
    ),
    el('h3', { textContent: 'Restore' }),
    el('p', {
      className: 'note',
      textContent: 'Restore reads purchases from the App Store or Google Play, so it lives in the mobile SDKs. On the web, identify the same user id and the entitlements are already there.',
    }),
  );
}
