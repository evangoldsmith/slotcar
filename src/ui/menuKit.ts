// Small builders the menu screens share: elements and buttons, rows of
// choices (one of which is picked), a screen's header with its back button
// and coin balance, and medal dots.

import type { Medal } from '../progress/progression';
import { BACK_ICON } from './menuArt';
import { coinBadge } from './unlocks';

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

/** An element holding markup this code wrote (the SVG drawings), never player text. */
export function drawing(className: string, markup: string): HTMLElement {
  const el = element('div', className);
  el.innerHTML = markup;
  return el;
}

export function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const el = element('button', className, text);
  el.type = 'button';
  el.onclick = onClick;
  return el;
}

/** A round button with only an icon; `label` is what screen readers say. */
export function iconButton(label: string, icon: string, onClick: () => void): HTMLButtonElement {
  const el = button('', 'round-btn', onClick);
  el.innerHTML = icon;
  el.setAttribute('aria-label', label);
  el.title = label;
  return el;
}

export interface Choice<T> {
  value: T;
  text: string;
  /** A second, smaller line under the text. */
  sub?: string;
}

/** A row of buttons where exactly one is chosen (a radio group). */
export function segmented<T>(
  label: string,
  choices: readonly Choice<T>[],
  chosen: T,
  choose: (value: T) => void,
): HTMLElement {
  const row = element('div', 'segmented');
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', label);
  for (const choice of choices) {
    const el = button(choice.text, 'seg', () => choose(choice.value));
    el.setAttribute('role', 'radio');
    el.setAttribute('aria-checked', String(choice.value === chosen));
    if (choice.sub) el.append(element('small', '', choice.sub));
    row.append(el);
  }
  return row;
}

/** A labelled group: a small heading over its control. */
export function group(label: string, control: HTMLElement): HTMLElement {
  const box = element('div', 'menu-group');
  box.append(element('span', 'menu-label', label), control);
  return box;
}

/** A sub-screen's header: back button, the screen's name on a tilted badge, coins. */
export function screenHeader(name: string, coins: number | null, back: () => void): HTMLElement {
  const header = element('div', 'screen-head');
  const badge = element('h2', 'title-badge small', name);
  header.append(iconButton('Back', BACK_ICON, back), badge, element('div', 'spacer'));
  if (coins !== null) header.append(coinBadge('p', coins));
  return header;
}

/** A medal-colored dot. */
export function medalDot(medal: Medal): HTMLElement {
  return element('span', 'medal-dot ' + medal);
}
