// The garage's Paint tab: see-through buttons over the paint pots, a ring and
// a name tag on the open one, the Body, Accent and Number tabs, and the race
// number's own two buttons.

import { isValidRaceNumber, type CarPaint } from '../../sim/carStats';
import { BACK_ICON, FORWARD_ICON } from '../menuArt';
import { button, element, iconButton } from '../menuKit';
import { PALETTE } from '../paints';
import type { Box } from './garageLayout';

export type PaintTarget = 'body' | 'accent' | 'number';

const TARGETS: readonly { id: PaintTarget; name: string }[] = [
  { id: 'body', name: 'Body' },
  { id: 'accent', name: 'Accent' },
  { id: 'number', name: 'Number' },
];
/** Race numbers go from 1 to this, then start again. */
const LAST_NUMBER = 99;
/** The name tag stays this far from the window's sides, and over its pot, px. */
const TAG_MARGIN = 10;
const TAG_GAP = 4;

export interface PaintState {
  paint: CarPaint;
  target: PaintTarget;
}

export interface PaintView {
  /** The buttons over the pots. */
  readonly pots: HTMLElement;
  /** The tabs, the number's buttons and the drive buttons. */
  readonly tools: HTMLElement;
  update(state: PaintState): void;
  /** Lays the buttons over the pots. */
  place(pots: readonly Box[], windowWidth: number): void;
}

/** Which pot holds the color being changed, or -1 while choosing a number. */
export const openPot = ({ paint, target }: PaintState): number =>
  target === 'number' ? -1 : PALETTE.findIndex(({ color }) => color === paint[target]);

export function createPaintView(
  pickTarget: (target: PaintTarget) => void,
  change: (paint: Partial<CarPaint>) => void,
  driveButtons: HTMLElement,
): PaintView {
  let state: PaintState = { paint: { body: '', accent: '', number: 1 }, target: 'body' };

  const pots = element('div', 'garage-pots');
  pots.setAttribute('role', 'radiogroup');
  const potButtons = PALETTE.map(({ name, color }) => {
    const pot = button('', 'garage-pot', () => {
      if (state.target !== 'number') change({ [state.target]: color });
    });
    pot.setAttribute('role', 'radio');
    pot.setAttribute('aria-label', name);
    pot.title = name;
    return pot;
  });
  const tag = element('div', 'garage-pot-tag');
  tag.setAttribute('aria-hidden', 'true');
  pots.append(...potButtons, tag);

  const tools = element('div', 'garage-paint-tools');
  const tabs = element('div', 'garage-switch');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'What to paint');
  const tabButtons = TARGETS.map(({ id, name }) => {
    const tab = button(name, '', () => pickTarget(id));
    tab.setAttribute('role', 'tab');
    return tab;
  });
  tabs.append(...tabButtons);

  const step = (by: number) => {
    const next = ((state.paint.number - 1 + by + LAST_NUMBER) % LAST_NUMBER) + 1;
    if (isValidRaceNumber(next)) change({ number: next });
  };
  const number = element('div', 'garage-number');
  const value = element('span', 'garage-number-value');
  value.setAttribute('aria-live', 'polite');
  number.append(
    iconButton('Lower race number', BACK_ICON, () => step(-1)),
    value,
    iconButton('Higher race number', FORWARD_ICON, () => step(1)),
  );
  tools.append(tabs, number, driveButtons);

  return {
    pots,
    tools,
    update(next) {
      state = next;
      const open = openPot(state);
      pots.setAttribute('aria-label', state.target === 'accent' ? 'Accent color' : 'Body color');
      potButtons.forEach((pot, i) => pot.setAttribute('aria-checked', String(i === open)));
      tag.hidden = open < 0;
      if (open >= 0) tag.textContent = PALETTE[open].name;
      tabButtons.forEach((tab, i) =>
        tab.setAttribute('aria-selected', String(TARGETS[i].id === state.target)),
      );
      number.hidden = state.target !== 'number';
      value.textContent = String(state.paint.number);
    },
    place(boxes, windowWidth) {
      potButtons.forEach((pot, i) => {
        const { left, top, width, height } = boxes[i];
        pot.style.translate = `${left}px ${top}px`;
        pot.style.width = `${width}px`;
        pot.style.height = `${height}px`;
      });
      const box = boxes[openPot(state)];
      if (!box) return;
      const half = tag.offsetWidth / 2 + TAG_MARGIN;
      const middle = Math.max(half, Math.min(windowWidth - half, box.left + box.width / 2));
      tag.style.translate = `${middle - tag.offsetWidth / 2}px ${box.top - tag.offsetHeight - TAG_GAP}px`;
    },
  };
}
