// The pieces of the garage screen, each built from plain data: a car card,
// the stats card (with green and red previews of a part change), the paint
// panel and the parts panel (slot tiles, then the chosen slot's parts with
// what each one gains and costs). garage.ts holds the state and wires them up.

import type { Build, CarDefinition, CarPaint, CarStats } from '../sim/carStats';
import { isValidRaceNumber } from '../sim/carStats';
import { cornerSafeSpeed } from '../sim/physics';
import { findPart, PARTS, type PartSlot, type SlotId } from '../sim/parts';
import { STAT_MAX } from '../sim/tuning';
import { carIcon } from './carArt';
import { MPH_PER_UNIT_SPEED } from './format';
import { LOCK_ICON } from './menuArt';
import { button, element } from './menuKit';
import { PALETTE } from './paints';
import { slotIcon } from './partIcons';
import { formatCoins } from './unlocks';

/** Corner radius used for the "corner speed" figure, as in the spec's roster table, units. */
const REFERENCE_CORNER_RADIUS = 10;

const STATS: readonly { key: keyof CarStats; label: string }[] = [
  { key: 'speed', label: 'Speed' },
  { key: 'acceleration', label: 'Acceleration' },
  { key: 'handling', label: 'Handling' },
];

export function lockedLine(text: string): HTMLElement {
  const line = element('span', 'locked-line');
  line.innerHTML = LOCK_ICON;
  line.append(text);
  return line;
}

/** A car in the garage's list: its icon, name and whether it is owned. */
export function carCard(
  car: CarDefinition,
  badge: HTMLElement,
  note: string | null,
  lock: string,
  selected: boolean,
  pick: () => void,
): HTMLButtonElement {
  const card = button('', 'garage-car', pick);
  card.setAttribute('role', 'tab');
  card.setAttribute('aria-selected', String(selected));
  const name = element('span', 'garage-car-name', car.shortName);
  name.append(' ', badge);
  card.append(
    carIcon(car),
    name,
    note !== null ? element('span', 'garage-car-note', note) : lockedLine(lock),
  );
  return card;
}

/**
 * Stat bars for the fitted build (`now`) and a previewed one (`next`):
 * points gained show green, points lost red.
 */
export function statsCard(
  now: CarStats,
  next: CarStats,
  nextCar: CarDefinition,
  points: { now: number; next: number; limit: number },
  badges: { now: HTMLElement; next: HTMLElement | null },
  ratingChange = 0,
): HTMLElement {
  const card = element('div', 'garage-stats');
  const classRow = element('div', 'g-class-row');
  const classes = element('span', 'g-class');
  classes.append(badges.now);
  if (badges.next) classes.append(' → ', badges.next);
  if (ratingChange !== 0) {
    classes.append(
      element(
        'span',
        'g-rating-change ' + (ratingChange > 0 ? 'up' : 'down'),
        (ratingChange > 0 ? '+' : '−') + Math.abs(ratingChange),
      ),
    );
  }
  classRow.append(element('span', 'g-label', 'Class'), classes);
  card.append(classRow);
  const topSpeed = Math.round(nextCar.physics.topSpeed * MPH_PER_UNIT_SPEED);
  const cornerSpeed = Math.round(
    cornerSafeSpeed(1 / REFERENCE_CORNER_RADIUS, nextCar.physics.grip) * MPH_PER_UNIT_SPEED,
  );
  const notes: Record<keyof CarStats, string> = {
    speed: `${topSpeed} mph top`,
    acceleration: '',
    handling: `${cornerSpeed} mph corners`,
  };
  for (const { key, label } of STATS) {
    const row = element('div', 'g-stat');
    const bar = element('span', 'g-bar');
    bar.setAttribute('role', 'meter');
    bar.setAttribute('aria-label', `${label} ${next[key]} of ${STAT_MAX}`);
    for (let n = 1; n <= STAT_MAX; n++) {
      const kind =
        n <= Math.min(now[key], next[key])
          ? 'on'
          : n <= next[key]
            ? 'gain'
            : n <= now[key]
              ? 'loss'
              : '';
      const pip = element('i', kind);
      // Gained pips grow in one after another, from the first changed one.
      if (kind === 'gain' || kind === 'loss') {
        pip.style.setProperty('--i', String(n - Math.min(now[key], next[key]) - 1));
      }
      bar.append(pip);
    }
    const change = next[key] - now[key];
    const value = element(
      'span',
      'g-value' + (change > 0 ? ' up' : change < 0 ? ' down' : ''),
      change === 0 ? String(now[key]) : `${now[key]} → ${next[key]}`,
    );
    row.append(
      element('span', 'g-label', label),
      bar,
      value,
      element('span', 'g-note', notes[key]),
    );
    card.append(row);
  }
  const pointsRow = element('div', 'g-points');
  pointsRow.append(element('span', 'g-points-label', 'Upgrades'));
  const pips = element('span', 'g-pips');
  for (let i = 0; i < points.limit; i++) {
    const kind =
      i < Math.min(points.now, points.next)
        ? 'on'
        : i < points.next
          ? 'gain'
          : i < points.now
            ? 'loss'
            : '';
    pips.append(element('i', kind));
  }
  const over = points.next > points.limit;
  const text =
    points.next === points.now
      ? `${points.now} of ${points.limit} fitted`
      : `${points.now} → ${points.next} of ${points.limit}` + (over ? ': too many' : '');
  pointsRow.append(pips, element('span', 'g-points-text' + (over ? ' over' : ''), text));
  card.append(pointsRow);
  return card;
}

/** Body and accent swatches and the race number. */
export function paintPanel(paint: CarPaint, change: (paint: CarPaint) => void): HTMLElement {
  const panel = element('div', 'garage-paint');
  const swatches = (kind: 'body' | 'accent') => {
    const row = element('div', 'swatches');
    row.setAttribute('role', 'radiogroup');
    row.setAttribute('aria-label', kind === 'body' ? 'Body color' : 'Accent color');
    for (const { name, color } of PALETTE) {
      const swatch = button('', 'swatch', () => change({ ...paint, [kind]: color }));
      swatch.style.background = color;
      swatch.title = name;
      swatch.setAttribute('role', 'radio');
      swatch.setAttribute('aria-label', name);
      swatch.setAttribute('aria-checked', String(paint[kind] === color));
      row.append(swatch);
    }
    return row;
  };
  const step = (delta: number) => {
    const next = ((paint.number - 1 + delta + 99) % 99) + 1;
    if (isValidRaceNumber(next)) change({ ...paint, number: next });
  };
  const numberRow = element('div', 'number-picker');
  const minus = button('−', 'ui-btn small', () => step(-1));
  minus.setAttribute('aria-label', 'Lower race number');
  const plus = button('+', 'ui-btn small', () => step(1));
  plus.setAttribute('aria-label', 'Higher race number');
  const value = element('span', 'number-value', String(paint.number).padStart(2, '0'));
  value.setAttribute('aria-live', 'polite');
  numberRow.append(minus, value, plus);
  panel.append(
    element('h3', 'menu-label', 'Body'),
    swatches('body'),
    element('h3', 'menu-label', 'Accent'),
    swatches('accent'),
    element('h3', 'menu-label', 'Number'),
    numberRow,
  );
  return panel;
}

export interface PartsPanelState {
  fitted: Build;
  slot: SlotId;
  /** The part being looked at in the slot (null: stock). */
  previewing: string | null;
  owns(partId: string): boolean;
  pickSlot(slot: SlotId): void;
  pickPart(partId: string | null): void;
}

function effectChips(effect: CarStats): HTMLElement {
  const chips = element('span', 'part-chips');
  for (const { key, label } of STATS) {
    const value = effect[key];
    if (value === 0) continue;
    const short = key === 'acceleration' ? 'Accel' : label;
    chips.append(
      element(
        'span',
        'chip ' + (value > 0 ? 'up' : 'down'),
        `${value > 0 ? '+' : '−'}${Math.abs(value)} ${short}`,
      ),
    );
  }
  if (!chips.childElementCount) chips.append(element('span', 'chip', 'No change'));
  return chips;
}

function slotTile(slot: PartSlot, state: PartsPanelState): HTMLButtonElement {
  const fittedId = state.fitted[slot.id] ?? null;
  const fittedPart = fittedId ? findPart(slot.id, fittedId) : null;
  const tile = button('', 'slot-tile', () => state.pickSlot(slot.id));
  tile.setAttribute('role', 'tab');
  tile.setAttribute('aria-selected', String(slot.id === state.slot));
  const icon = element('span', `part-icon ${slot.id}`);
  icon.innerHTML = slotIcon(slot.id);
  if (fittedPart) {
    const tier = slot.parts.indexOf(fittedPart) + 1;
    icon.append(element('span', 'part-tier', String(tier)));
  }
  tile.append(
    icon,
    element('span', 'slot-name', slot.name),
    element('span', 'slot-part', fittedPart?.name ?? 'Stock'),
  );
  return tile;
}

/** The six slot tiles, then the chosen slot's stock part and upgrades. */
export function partsPanel(state: PartsPanelState): HTMLElement {
  const panel = element('div', 'garage-parts');
  const tiles = element('div', 'slot-tiles');
  tiles.setAttribute('role', 'tablist');
  tiles.setAttribute('aria-label', 'Part slots');
  for (const slot of PARTS.slots) tiles.append(slotTile(slot, state));

  const slot = PARTS.slots.find((s) => s.id === state.slot) ?? PARTS.slots[0];
  const list = element('div', 'part-options');
  list.setAttribute('role', 'radiogroup');
  list.setAttribute('aria-label', `${slot.name} parts`);
  const fittedId = state.fitted[slot.id] ?? null;
  const options: {
    id: string | null;
    name: string;
    blurb: string;
    effect: CarStats;
    price: number;
  }[] = [
    {
      id: null,
      name: 'Stock',
      blurb: 'The part the car came with.',
      effect: { speed: 0, acceleration: 0, handling: 0 },
      price: 0,
    },
    ...slot.parts,
  ];
  for (const option of options) {
    const row = button('', 'part-option', () => state.pickPart(option.id));
    row.setAttribute('role', 'radio');
    row.setAttribute('aria-checked', String(option.id === state.previewing));
    const status =
      option.id === fittedId
        ? 'Fitted'
        : option.id === null || state.owns(option.id)
          ? 'Owned'
          : formatCoins(option.price).replace(' coins', '');
    const text = element('span', 'part-text');
    text.append(element('span', 'part-name', option.name), effectChips(option.effect));
    text.title = option.blurb;
    row.append(
      text,
      element('span', 'part-status' + (status === 'Fitted' ? ' fitted' : ''), status),
    );
    list.append(row);
  }
  panel.append(tiles, element('h3', 'menu-label', `${slot.name} parts`), list);
  const blurb = options.find((o) => o.id === state.previewing)?.blurb;
  if (blurb) panel.append(element('p', 'part-blurb', blurb));
  return panel;
}
