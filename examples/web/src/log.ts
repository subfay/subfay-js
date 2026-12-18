/** The log under every screen: each SDK call, its result as JSON, and any error. */
type Kind = 'call' | 'ok' | 'error' | 'info';

let list: HTMLElement;

export function mountLog(root: HTMLElement): void {
  root.className = 'log';
  root.innerHTML = '<div class="head"><span>Log</span><button type="button">Clear</button></div><div></div>';
  list = root.lastElementChild as HTMLElement;
  root.querySelector('button')!.addEventListener('click', () => (list.innerHTML = ''));
}

export function write(kind: Kind, text: string, data?: unknown): void {
  const line = document.createElement('pre');
  line.className = kind;
  const time = new Date().toLocaleTimeString();
  line.textContent = `${time} ${text}${data === undefined ? '' : '\n' + format(data)}`;
  list.prepend(line);
}

/** Runs one SDK call; logs it and returns undefined on failure instead of throwing. */
export async function run<T>(label: string, call: () => Promise<T> | T): Promise<T | undefined> {
  write('call', `→ ${label}`);
  try {
    const result = await call();
    write('ok', `✓ ${label}`, result ?? 'done');
    return result;
  } catch (error) {
    write('error', `✗ ${label}`, error);
    return undefined;
  }
}

function format(data: unknown): string {
  if (data instanceof Error) {
    const extra = Object.entries(data).filter(([k]) => k !== 'stack');
    return `${data.name}: ${data.message}${extra.length ? '\n' + JSON.stringify(Object.fromEntries(extra), null, 2) : ''}`;
  }
  if (typeof data === 'string') return data;
  try {
    return JSON.stringify(data, null, 2);
  } catch {
    return String(data);
  }
}
