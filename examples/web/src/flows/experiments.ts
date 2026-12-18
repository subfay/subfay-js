import type { SubfayClient } from '@subfay/sdk';

type ExperimentAssignment = Awaited<ReturnType<SubfayClient['getAssignment']>>;
import { run, write } from '../log';
import { client } from '../state';
import { action, field, row, screen } from '../ui';

export function experimentsScreen(): HTMLElement {
  const experimentKey = field('Experiment key');
  const eventName = field('Event name', 'purchase');
  let assignment: ExperimentAssignment | undefined;

  const needAssignment = () => {
    if (!assignment) write('error', 'Get an assignment first.');
    return assignment;
  };

  return screen(
    '7. Experiments',
    'A/B tests set up in the dashboard. Get the variant for this customer, record that they saw it, then record ' +
      'the conversion. The assignment needs the customer profile, so the sample loads it first.',
    row(experimentKey),
    row(
      action('Get assignment', async () => {
        if (!client().getCachedCustomer()) await run('getCustomer()', () => client().getCustomer());
        assignment = await run(`getAssignment("${experimentKey.value.trim()}")`, () => client().getAssignment(experimentKey.value.trim()));
      }),
      action('Track impression', async () => {
        const a = needAssignment();
        if (a) await run('trackImpression()', () => client().trackImpression(a.experimentId, a.variantId));
      }),
    ),
    row(
      eventName,
      action('Track event', async () => {
        const a = needAssignment();
        if (a) await run(`trackEvent("${eventName.value.trim()}")`, () => client().trackEvent(a.experimentId, a.variantId, eventName.value.trim()));
      }),
    ),
  );
}
