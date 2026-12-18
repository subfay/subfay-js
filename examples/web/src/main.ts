import './style.css';
import { mountLog } from './log';
import { state } from './state';
import { el } from './ui';
import { configureScreen } from './flows/configure';
import { identifyScreen } from './flows/identify';
import { entitlementsScreen } from './flows/entitlements';
import { offeringScreen } from './flows/offering';
import { purchaseScreen } from './flows/purchase';
import { balancesScreen } from './flows/balances';
import { experimentsScreen } from './flows/experiments';

/** One screen per flow; each is a separate file under src/flows. */
const flows = [
  { id: 'configure', title: '1. Configure', subtitle: 'Publishable key', make: () => configureScreen(refresh) },
  { id: 'identify', title: '2. Identify', subtitle: 'Your user id ↔ customer', make: identifyScreen },
  { id: 'entitlements', title: '3. Entitlements', subtitle: 'What the user can access', make: entitlementsScreen },
  { id: 'offering', title: '4. Offering', subtitle: 'Plans and paywall', make: offeringScreen },
  { id: 'purchase', title: '5. Check a purchase', subtitle: 'Server validation, restore', make: purchaseScreen },
  { id: 'balances', title: '6. Balances', subtitle: 'Consumables', make: balancesScreen },
  { id: 'experiments', title: '7. Experiments', subtitle: 'A/B tests', make: experimentsScreen },
];

const app = document.getElementById('app')!;
const nav = el('nav', {}, el('h1', { textContent: 'Subfay web sample' }), el('p', { textContent: 'Run each flow on its own. Start with Configure.' }));
const content = el('div');
const log = el('div');
app.append(nav, el('main', {}, content, log));
mountLog(log);

const links = flows.map((flow) => {
  const link = el('a', { href: `#${flow.id}` }, flow.title, el('small', { textContent: flow.subtitle }));
  nav.append(link);
  return { flow, link };
});
const screens = new Map<string, HTMLElement>();

function refresh(): void {
  const id = location.hash.slice(1) || 'configure';
  const current = state.client ? flows.find((f) => f.id === id) ?? flows[0] : flows[0];
  for (const { flow, link } of links) {
    link.classList.toggle('active', flow === current);
    link.classList.toggle('locked', !state.client && flow.id !== 'configure');
  }
  if (!screens.has(current.id)) screens.set(current.id, current.make());
  content.replaceChildren(screens.get(current.id)!);
}

window.addEventListener('hashchange', refresh);
refresh();
