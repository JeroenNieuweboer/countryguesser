type Attrs = Record<string, string | boolean | ((e: Event) => void)>;

/** Tiny element helper: h('button', { class: 'x', onclick: fn }, 'text'). */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false) el.setAttribute(k, v);
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

/** Keep the phone keyboard open: buttons with this don't take focus from the text field. */
export function keepFocus(el: HTMLElement): HTMLElement {
  el.addEventListener('pointerdown', (e) => e.preventDefault());
  return el;
}

/** Size the app to the visible area, so the phone keyboard never covers the map or the input. */
export function fitToVisualViewport(app: HTMLElement): void {
  const vv = window.visualViewport;
  if (!vv) return;
  const update = () => {
    app.style.height = `${vv.height}px`;
    app.style.transform = `translateY(${vv.offsetTop}px)`;
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  update();
}
