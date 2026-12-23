// The garage's car card: the car's name between its previous and next arrows,
// its class and rating, and a bar of ten blocks for each stat. A part being
// looked at shows its gain in green and its loss in red.

import type { CarDefinition, CarStats } from '../../sim/carStats';
import { cornerSafeSpeed } from '../../sim/physics';
import { STAT_MAX } from '../../sim/tuning';
import { classBadge, type ClassRating } from '../classBadge';
import { MPH_PER_UNIT_SPEED } from '../format';
import { BACK_ICON, FORWARD_ICON } from '../menuArt';
import { element, iconButton } from '../menuKit';

/** Corner radius for the "corner speed" note, as in the spec's roster table, units. */
const REFERENCE_CORNER_RADIUS = 10;

export const STATS: readonly { key: keyof CarStats; label: string; short: string }[] = [
  { key: 'speed', label: 'Speed', short: 'Speed' },
  { key: 'acceleration', label: 'Acceleration', short: 'Accel' },
  { key: 'handling', label: 'Handling', short: 'Handling' },
];

export interface CarPanelState {
  /** The car with the parts being looked at. */
  car: CarDefinition;
  /** Its stats and rating with the parts it has, and with the ones being looked at. */
  now: { stats: CarStats; rated: ClassRating };
  next: { stats: CarStats; rated: ClassRating };
}

export interface CarPanel {
  readonly root: HTMLElement;
  update(state: CarPanelState): void;
  /** Uses the car's short name, where the card is narrow. */
  shortenName(short: boolean): void;
}

export function createCarPanel(step: (by: 1 | -1) => void): CarPanel {
  const root = element('section', 'garage-card');
  root.setAttribute('aria-label', 'Car');
  const name = element('h2', 'garage-car-name');
  const rating = element('div', 'garage-rating');
  const title = element('div', 'garage-car-title');
  title.setAttribute('aria-live', 'polite');
  title.append(name, rating);
  const head = element('div', 'garage-card-head');
  head.append(
    iconButton('Previous car', BACK_ICON, () => step(-1)),
    title,
    iconButton('Next car', FORWARD_ICON, () => step(1)),
  );
  const stats = element('div', 'garage-stats');
  root.append(head, stats);
  let shown: CarDefinition | null = null;
  let shortName = false;
  const showName = () => {
    name.textContent = (shortName ? shown?.shortName : shown?.name) ?? '';
  };

  return {
    root,
    update({ car, now, next }) {
      shown = car;
      showName();
      rating.replaceChildren(...ratingParts(now.rated, next.rated));
      stats.replaceChildren(...STATS.map((stat) => statRow(stat, car, now.stats, next.stats)));
    },
    shortenName(short) {
      shortName = short;
      showName();
    },
  };
}

/** The class badge, and how much the part being looked at changes the rating. */
function ratingParts(now: ClassRating, next: ClassRating): HTMLElement[] {
  const change = next.rating - now.rating;
  if (change === 0) return [classBadge(now)];
  const direction = change > 0 ? 'up' : 'down';
  const amount = (change > 0 ? '+' : '−') + Math.abs(change);
  return [classBadge(next), element('span', `garage-rating-change ${direction}`, amount)];
}

/** What a stat means on the road, shown on hover. */
function speedNote(key: keyof CarStats, { physics }: CarDefinition): string {
  const mph = (speed: number) => Math.round(speed * MPH_PER_UNIT_SPEED);
  if (key === 'speed') return `${mph(physics.topSpeed)} mph top speed`;
  if (key === 'handling') {
    return `${mph(cornerSafeSpeed(1 / REFERENCE_CORNER_RADIUS, physics.grip))} mph through a corner`;
  }
  return '';
}

function statRow(
  { key, label, short }: (typeof STATS)[number],
  car: CarDefinition,
  now: CarStats,
  next: CarStats,
): HTMLElement {
  const [was, is] = [now[key], next[key]];
  const row = element('div', 'garage-stat');
  row.title = speedNote(key, car);
  const text = element('span', 'garage-stat-name');
  text.append(element('span', 'long', label), element('span', 'short', short));
  const direction = is > was ? 'up' : is < was ? 'down' : '';
  const value = element(
    'span',
    `garage-stat-value ${direction}`,
    is === was ? String(was) : `${was} → ${is}`,
  );
  const bar = element('span', 'garage-bar');
  bar.setAttribute('role', 'meter');
  bar.setAttribute('aria-label', `${label} ${is} of ${STAT_MAX}`);
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', String(STAT_MAX));
  bar.setAttribute('aria-valuenow', String(is));
  for (let n = 1; n <= STAT_MAX; n++) {
    const kind = n <= Math.min(was, is) ? 'on' : n <= is ? 'gain' : n <= was ? 'loss' : '';
    const block = element('i', kind);
    // Changed blocks appear one after another, from the first one.
    block.style.setProperty('--i', String(Math.max(0, n - Math.min(was, is) - 1)));
    bar.append(block);
  }
  row.append(text, value, bar);
  return row;
}
