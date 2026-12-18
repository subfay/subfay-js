import type { CurrentOffering } from '@subfay/sdk';
import { run, write } from '../log';
import { client, state } from '../state';
import { action, el, row, screen } from '../ui';

export function offeringScreen(): HTMLElement {
  const plans = el('div', { className: 'plans' });

  const render = (offering: CurrentOffering) => {
    plans.replaceChildren(
      ...offering.plans.map((plan) =>
        el(
          'div',
          { className: 'plan' },
          ...(plan.promoBadge ? [el('span', { className: 'badge', textContent: plan.promoBadge })] : []),
          el('h3', { textContent: plan.displayName }),
          el('div', { className: 'note', textContent: `${plan.planType} · ${plan.products.map((p) => p.storeProductId).join(', ')}` }),
          offering.currentPlan?.identifier === plan.identifier ? el('p', { textContent: 'Your current plan' }) : el('span'),
          action('Choose', async () =>
            write('info', `Chose ${plan.identifier}. Paying on the web needs Stripe, which Subfay does not support for apps yet; buy in the iOS or Android app.`),
          ),
        ),
      ),
    );
  };

  return screen(
    '4. Offering',
    'The current offering and its plans, as set in the dashboard. Works before identify; after identify it also ' +
      'tells you which plan the customer is on (for upgrade and downgrade screens). The paywall design comes back ' +
      'in offering.paywall.',
    row(
      action('Load offering', async () => {
        const offering = await run('getCurrentOffering()', () => client().getCurrentOffering(state.customerId ?? undefined));
        if (offering) render(offering);
        else plans.replaceChildren(el('p', { className: 'note', textContent: 'No current offering: mark one as current in the dashboard.' }));
      }),
    ),
    plans,
  );
}
