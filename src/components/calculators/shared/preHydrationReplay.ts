/**
 * The replay step of usePreHydrationSync (build 1c), on its own so a component that
 * needs only the replay (the station-page VA block, build S-VA) doesn't ship the
 * calculator URL-settings list that usePreHydrationSync imports for its URL rewrite.
 * Moved here unchanged.
 */

const SKIP_INPUT_TYPES = new Set(['hidden', 'email', 'password', 'file', 'submit', 'button', 'reset', 'image']);

/**
 * The option the server rendered as selected: React's server HTML writes `selected` on
 * it. null when no option carries it, i.e. React created this select on the client
 * (a client-side navigation): there was no server HTML to change, so nothing to replay.
 */
function serverSelectValue(sel: HTMLSelectElement): string | null {
  for (const o of sel.options) if (o.defaultSelected) return o.value;
  return null;
}

/**
 * The prototype's value setter, which bypasses React's per-node tracker. React
 * fires onChange only when the DOM value differs from the value it last saw.
 */
function setValueUntracked(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
}

function setCheckedUntracked(el: HTMLInputElement, checked: boolean) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set?.call(el, checked);
}

/** The DOM event React's onChange listens to for this control. */
function changeEventFor(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): readonly string[] {
  if (el instanceof HTMLSelectElement) return ['change'];
  if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) return ['click'];
  return ['input', 'change'];
}

/**
 * Replays each pre-hydration change as the event React listens for. Returns the
 * number of fields replayed. During hydration React sets `defaultValue` /
 * `defaultChecked` to its own (server) value and leaves the DOM value alone, so
 * a difference between the two is a change the visitor made before hydration.
 */
export function replayPreHydrationInput(root: HTMLElement): number {
  let replayed = 0;
  const fields = root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    'input, select, textarea',
  );
  // An event can make React hydrate synchronously and run this effect before that
  // event reaches its handler (a pick made just as the JS lands). When it is the event
  // React's onChange listens to on its target, that event delivers the value: the
  // target is only primed (React's last-seen value set back to the server's, so the
  // event registers as a change), never replayed. A nested replay would let React's
  // controlled-input restore reset the DOM before the outer handler reads it.
  const ev = typeof window !== 'undefined' ? window.event : undefined;
  for (const el of fields) {
    if (el.disabled || el.closest('[data-presync="off"]')) continue;
    const primeOnly = !!ev && ev.target === el && changeEventFor(el).includes(ev.type);

    if (el instanceof HTMLSelectElement) {
      const server = serverSelectValue(el);
      if (el.multiple || server === null || el.value === server) continue;
      // A select has no last-seen value: React runs onChange on every change event.
      if (!primeOnly) el.dispatchEvent(new Event('change', { bubbles: true }));
      replayed++;
      continue;
    }

    if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
      if (el.checked === el.defaultChecked) continue;
      // In a radio group the newly checked radio carries the change.
      if (el.type === 'radio' && !el.checked) continue;
      const checked = el.checked;
      el.checked = !checked; // through React's tracker: its last-seen value is the server's
      if (primeOnly) setCheckedUntracked(el, checked);
      else el.click(); // back to the visitor's choice; React sees the change and runs onChange
      replayed++;
      continue;
    }

    if (el.readOnly || (el instanceof HTMLInputElement && SKIP_INPUT_TYPES.has(el.type))) continue;
    if (el.value === el.defaultValue) continue;
    const value = el.value;
    el.value = el.defaultValue; // through React's tracker: its last-seen value is the server's
    setValueUntracked(el, value); // DOM back to the visitor's text, tracker untouched
    if (!primeOnly) el.dispatchEvent(new Event('input', { bubbles: true }));
    replayed++;
  }
  return replayed;
}
