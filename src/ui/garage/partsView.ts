// The garage's Parts tab: a label for each part slot, joined by a line to its
// spot on the car, and the red drawer with the chosen slot's parts. The labels
// stay put; the ends of their lines follow the car as it turns.

import type { Build, CarStats } from '../../sim/carStats';
import { findPart, PARTS, type PartSlot, type SlotId } from '../../sim/parts';
import { button, element } from '../menuKit';
import { slotIcon } from '../partIcons';
import { scroller } from '../scrollers';
import { STATS } from './carPanel';
import type { Point, Size } from './garageLayout';

const SVG = 'http://www.w3.org/2000/svg';
/** Size of the dot on the car, px. */
const DOT_RADIUS = 8;
/** A dot that moved less than this stays where it is, px. */
const DOT_MOVED = 0.25;

export interface PartsState {
  fitted: Build;
  slot: SlotId;
  /** The part being looked at in the slot (null: stock). */
  looking: string | null;
  owns(partId: string): boolean;
  /** What the drawer's main button says, and whether it can be pressed. */
  action: { text: string; enabled: boolean };
  /** Upgrades fitted now, and with the part being looked at. */
  upgrades: { now: number; next: number };
}

export interface PartsActions {
  pickSlot(slot: SlotId): void;
  pickPart(partId: string | null): void;
  /** Buys or fits the part being looked at. */
  act(): void;
}

export interface PartsView {
  /** The lines, then the labels over them. */
  readonly pins: HTMLElement;
  readonly drawer: HTMLElement;
  update(state: PartsState): void;
  labelSizes(): Record<SlotId, Size>;
  /** Puts the labels at these corners. */
  place(corners: Record<SlotId, Point>): void;
  /** Moves the ends of the lines onto the car. */
  follow(spots: Record<SlotId, Point>): void;
}

interface Pin {
  label: HTMLButtonElement;
  tier: HTMLElement;
  line: SVGLineElement;
  dot: SVGCircleElement;
  at: Point;
}

const money = (coins: number) => coins.toLocaleString('en-US');

/** `driveButtons` go in the drawer, under the main button. */
export function createPartsView(actions: PartsActions, driveButtons: HTMLElement): PartsView {
  const pins = element('div', 'garage-pins');
  const lines = document.createElementNS(SVG, 'svg');
  lines.setAttribute('class', 'garage-lines');
  lines.setAttribute('aria-hidden', 'true');
  const labels = element('div', 'garage-labels');
  labels.setAttribute('role', 'tablist');
  labels.setAttribute('aria-label', 'Part slots');
  pins.append(lines, labels);

  const bySlot = new Map<SlotId, Pin>();
  for (const slot of PARTS.slots) {
    const pin = createPin(slot, () => actions.pickSlot(slot.id));
    lines.append(pin.line, pin.dot);
    labels.append(pin.label);
    bySlot.set(slot.id, pin);
  }

  const drawer = element('section', 'garage-drawer');
  const options = scroller('garage-options');
  options.setAttribute('role', 'radiogroup');
  const act = button('', 'garage-btn buy', actions.act);
  const count = element('p', 'garage-upgrades');
  const buttons = element('div', 'garage-drawer-buttons');
  buttons.append(act, count, driveButtons);
  drawer.append(options, buttons);
  /** The slot the options were built for, to scroll back to the start for a new one. */
  let shownSlot: SlotId | null = null;

  return {
    pins,
    drawer,
    update(state) {
      for (const slot of PARTS.slots) {
        const pin = bySlot.get(slot.id);
        if (pin) showPin(pin, slot, state);
      }
      const slot = PARTS.slots.find(({ id }) => id === state.slot) ?? PARTS.slots[0];
      drawer.setAttribute('aria-label', `${slot.name} parts`);
      options.setAttribute('aria-label', `${slot.name} parts`);
      const scrolled =
        shownSlot === slot.id
          ? { left: options.scrollLeft, top: options.scrollTop }
          : { left: 0, top: 0 };
      const focused = options.contains(document.activeElement);
      options.replaceChildren(...partCards(slot, state, actions.pickPart));
      options.scrollTo(scrolled);
      const chosen = options.querySelector<HTMLElement>('[aria-checked="true"]');
      chosen?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (focused) chosen?.focus({ preventScroll: true });
      shownSlot = slot.id;

      act.textContent = state.action.text;
      act.disabled = !state.action.enabled;
      const { now, next } = state.upgrades;
      const over = next > PARTS.upgradeLimit;
      count.textContent = `${now === next ? now : `${now} → ${next}`} of ${PARTS.upgradeLimit} upgrades`;
      count.classList.toggle('over', over);
    },
    labelSizes() {
      const sizes: Partial<Record<SlotId, Size>> = {};
      for (const [slot, { label }] of bySlot) {
        sizes[slot] = { width: label.offsetWidth, height: label.offsetHeight };
      }
      return sizes as Record<SlotId, Size>;
    },
    place(corners) {
      for (const [slot, { label, line }] of bySlot) {
        const { x, y } = corners[slot];
        label.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
        line.setAttribute('x1', String(x + label.offsetWidth / 2));
        line.setAttribute('y1', String(y + label.offsetHeight / 2));
      }
    },
    follow(spots) {
      for (const [slot, pin] of bySlot) {
        const { x, y } = spots[slot];
        if (Math.abs(x - pin.at.x) < DOT_MOVED && Math.abs(y - pin.at.y) < DOT_MOVED) continue;
        pin.at = { x, y };
        pin.line.setAttribute('x2', x.toFixed(1));
        pin.line.setAttribute('y2', y.toFixed(1));
        pin.dot.setAttribute('cx', x.toFixed(1));
        pin.dot.setAttribute('cy', y.toFixed(1));
      }
    },
  };
}

function createPin(slot: PartSlot, pick: () => void): Pin {
  const label = button('', 'garage-label', pick);
  label.setAttribute('role', 'tab');
  const icon = element('span', `part-icon ${slot.id}`);
  icon.innerHTML = slotIcon(slot.id);
  const tier = element('span', 'part-tier');
  label.append(icon, element('span', 'garage-label-name', slot.name), tier);
  const line = document.createElementNS(SVG, 'line');
  const dot = document.createElementNS(SVG, 'circle');
  dot.setAttribute('r', String(DOT_RADIUS));
  return { label, tier, line, dot, at: { x: -Infinity, y: -Infinity } };
}

/** Marks the chosen label yellow, and numbers the slots that have an upgrade. */
function showPin({ label, tier, dot }: Pin, slot: PartSlot, state: PartsState): void {
  const chosen = slot.id === state.slot;
  const fittedId = state.fitted[slot.id] ?? null;
  const part = fittedId === null ? null : findPart(slot.id, fittedId);
  label.setAttribute('aria-selected', String(chosen));
  label.setAttribute('aria-label', `${slot.name}: ${part?.name ?? 'stock'}`);
  label.title = `${slot.name}: ${part?.name ?? 'stock'}`;
  dot.classList.toggle('chosen', chosen);
  tier.hidden = !part;
  tier.textContent = part ? String(slot.parts.indexOf(part) + 1) : '';
}

/** The stock part and the slot's upgrades, each a card to look at. */
function partCards(
  slot: PartSlot,
  state: PartsState,
  pick: (partId: string | null) => void,
): HTMLElement[] {
  const fittedId = state.fitted[slot.id] ?? null;
  const stock = {
    id: null,
    name: 'Stock',
    blurb: 'How it left the factory.',
    effect: { speed: 0, acceleration: 0, handling: 0 },
    price: 0,
  };
  return [stock, ...slot.parts].map(({ id, name, blurb, effect, price }) => {
    const card = button('', 'garage-part', () => pick(id));
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', String(id === state.looking));
    const status =
      id === fittedId ? 'Fitted' : id === null || state.owns(id) ? 'Owned' : money(price);
    const top = element('span', 'garage-part-top');
    top.append(element('span', 'garage-part-name', name), element('span', '', status));
    card.append(top, element('span', 'garage-part-blurb', blurb), effectChips(effect));
    return card;
  });
}

function effectChips(effect: CarStats): HTMLElement {
  const chips = element('span', 'garage-chips');
  for (const { key, short } of STATS) {
    const value = effect[key];
    if (value === 0) continue;
    const text = `${value > 0 ? '+' : '−'}${Math.abs(value)} ${short}`;
    chips.append(element('span', value > 0 ? 'up' : 'down', text));
  }
  if (!chips.childElementCount) chips.append(element('span', '', 'No change'));
  return chips;
}
