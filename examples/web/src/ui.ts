/** Tiny DOM helpers so each flow file reads like the SDK calls it makes. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function field(placeholder: string, value = ''): HTMLInputElement {
  return el('input', { placeholder, value, spellcheck: false, autocomplete: 'off' });
}

/** A button that runs one flow and is disabled while it runs. */
export function action(text: string, onClick: () => Promise<unknown>): HTMLButtonElement {
  const button = el('button', { type: 'button', textContent: text });
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await onClick();
    } finally {
      button.disabled = false;
    }
  });
  return button;
}

export function row(...children: Node[]): HTMLDivElement {
  return el('div', { className: 'row' }, ...children);
}

export function screen(title: string, explanation: string, ...children: Node[]): HTMLElement {
  return el('section', {}, el('h2', { textContent: title }), el('p', { className: 'explain', textContent: explanation }), ...children);
}
