// The garage panel: pick one of the three cars, see its stats, buy it with
// coins if it isn't owned yet, choose body color, accent color and race
// number, then take it to the test track (any car, owned or not) or into a
// race (owned cars). The 3D turntable is drawn by render/garageScene.ts; this
// file is only the DOM.

import type { CarDefinition, CarPaint } from '../sim/carStats';
import { isValidRaceNumber } from '../sim/carStats';
import { cornerSafeSpeed } from '../sim/physics';
import { STAT_MAX } from '../sim/tuning';
import { byId } from './dom';
import { MPH_PER_UNIT_SPEED } from './format';
import { PALETTE, type PaintStore } from './paints';
import type { Progress } from '../progress/progress';
import { carStatusText, formatCoins } from './unlocks';

/** Corner radius used for the "corner speed" figure, as in the spec's roster table, units. */
const REFERENCE_CORNER_RADIUS = 10;

export interface GarageActions {
  /** The shown car or its paint changed. */
  preview(car: CarDefinition, paint: CarPaint): void;
  testDrive(car: CarDefinition): void;
  race(car: CarDefinition): void;
  close(): void;
}

export interface Garage {
  open(carId: string): void;
  close(): void;
  readonly isOpen: boolean;
  /** The car currently shown. */
  readonly selected: CarDefinition;
  /** The part of the window the panel leaves free, for the turntable. */
  freeArea(): DOMRect;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function statRow(label: string, value: number, note: string): HTMLElement {
  const row = element('div', 'stat-row');
  row.append(element('span', 'stat-label', label));
  const bar = element('span', 'stat-bar');
  bar.setAttribute('role', 'meter');
  bar.setAttribute('aria-label', `${label} ${value} of ${STAT_MAX}`);
  for (let i = 1; i <= STAT_MAX; i++) bar.append(element('i', i <= value ? 'on' : ''));
  row.append(bar, element('span', 'stat-value', String(value)), element('span', 'stat-note', note));
  return row;
}

export function createGarage(
  cars: readonly CarDefinition[],
  paints: PaintStore,
  progress: Progress,
  actions: GarageActions,
): Garage {
  const root = byId('garage');
  // The panel itself never scrolls; this inner box does. A scrolling panel
  // fixed over the WebGL canvas made Chrome stop updating the canvas above it.
  const content = element('div', 'garage-scroll');
  root.replaceChildren(content);
  let selected = cars[0];
  let open = false;

  // Clicks on swatches and buttons must not count as throttle presses or keep focus.
  root.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button');
    if (button && e.detail) button.blur();
  });

  function swatches(kind: 'body' | 'accent', paint: CarPaint): HTMLElement {
    const row = element('div', 'swatches');
    row.setAttribute('role', 'radiogroup');
    row.setAttribute('aria-label', kind === 'body' ? 'Body color' : 'Accent color');
    for (const { name, color } of PALETTE) {
      const swatch = element('button', 'swatch');
      swatch.type = 'button';
      swatch.style.background = color;
      swatch.title = name;
      swatch.setAttribute('role', 'radio');
      swatch.setAttribute('aria-label', name);
      swatch.setAttribute('aria-checked', String(paint[kind] === color));
      swatch.onclick = () => updatePaint({ ...paint, [kind]: color });
      row.append(swatch);
    }
    return row;
  }

  function numberPicker(paint: CarPaint): HTMLElement {
    const row = element('div', 'number-picker');
    const step = (delta: number) => {
      const next = ((paint.number - 1 + delta + 99) % 99) + 1;
      if (isValidRaceNumber(next)) updatePaint({ ...paint, number: next });
    };
    const minus = element('button', 'ui-btn small', '−');
    minus.type = 'button';
    minus.setAttribute('aria-label', 'Lower race number');
    minus.onclick = () => step(-1);
    const plus = element('button', 'ui-btn small', '+');
    plus.type = 'button';
    plus.setAttribute('aria-label', 'Higher race number');
    plus.onclick = () => step(1);
    const value = element('span', 'number-value', String(paint.number).padStart(2, '0'));
    value.setAttribute('aria-live', 'polite');
    row.append(minus, value, plus);
    return row;
  }

  function updatePaint(paint: CarPaint): void {
    paints.set(selected, paint);
    actions.preview(selected, paint);
    render();
  }

  function select(car: CarDefinition): void {
    selected = car;
    actions.preview(car, paints.get(car));
    render();
  }

  function render(): void {
    const paint = paints.get(selected);
    const unlocked = progress.ownsCar(selected);
    content.replaceChildren();

    const header = element('div', 'garage-head');
    header.append(
      element('h2', '', 'Garage'),
      element('span', 'coin-badge', '🪙 ' + formatCoins(progress.coins)),
    );
    const close = element('button', 'ui-btn', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close garage');
    close.title = 'Close (G)';
    close.onclick = actions.close;
    header.append(close);

    const tabs = element('div', 'car-tabs');
    tabs.setAttribute('role', 'tablist');
    for (const car of cars) {
      const tab = element('button', 'car-tab', car.shortName);
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(car === selected));
      if (!progress.ownsCar(car)) {
        tab.classList.add('locked');
        tab.append(element('span', 'lock', '🔒'));
      }
      tab.onclick = () => select(car);
      tabs.append(tab);
    }

    const { physics, stats } = selected;
    const topSpeed = Math.round(physics.topSpeed * MPH_PER_UNIT_SPEED);
    const cornerSpeed = Math.round(
      cornerSafeSpeed(1 / REFERENCE_CORNER_RADIUS, physics.grip) * MPH_PER_UNIT_SPEED,
    );
    const info = element('div', 'car-info' + (unlocked ? '' : ' locked'));
    info.append(
      element('h3', '', selected.name),
      element('p', 'unlock', (unlocked ? '' : 'Locked: ') + carStatusText(selected, progress)),
      statRow('Speed', stats.speed, `${topSpeed} mph top`),
      statRow('Accel', stats.acceleration, ''),
      statRow('Handling', stats.handling, `${cornerSpeed} mph corners`),
    );

    const paintBox = element('div', 'paint');
    paintBox.append(
      element('div', 'paint-label', 'Body'),
      swatches('body', paint),
      element('div', 'paint-label', 'Accent'),
      swatches('accent', paint),
      element('div', 'paint-label', 'Number'),
      numberPicker(paint),
    );

    const actionsRow = element('div', 'garage-actions');
    const test = element('button', 'big-btn', 'Test track');
    test.type = 'button';
    test.onclick = () => actions.testDrive(selected);
    const race = element('button', 'big-btn primary', unlocked ? 'Race' : 'Race 🔒');
    race.type = 'button';
    race.disabled = !unlocked;
    race.title = unlocked ? 'Race the rival' : 'Locked: buy it, or try it on the test track';
    race.onclick = () => actions.race(selected);
    actionsRow.append(test, race);
    const price = progress.price(selected);
    if (!unlocked && price !== null) {
      const short = price - progress.coins;
      const buy = element(
        'button',
        'big-btn buy',
        short > 0 ? `Need ${formatCoins(short)} more` : `Buy for ${formatCoins(price)}`,
      );
      buy.type = 'button';
      buy.disabled = short > 0;
      buy.onclick = () => {
        if (progress.buyCar(selected)) render();
      };
      actionsRow.append(buy);
    }

    content.append(header, tabs, info, paintBox, actionsRow);
  }

  return {
    open(carId) {
      open = true;
      root.hidden = false;
      document.body.classList.add('in-garage');
      select(cars.find((c) => c.id === carId) ?? cars[0]);
    },
    close() {
      open = false;
      root.hidden = true;
      document.body.classList.remove('in-garage');
    },
    get isOpen() {
      return open;
    },
    get selected() {
      return selected;
    },
    freeArea() {
      const panel = root.getBoundingClientRect();
      const wide = innerWidth > innerHeight;
      return wide
        ? new DOMRect(0, 0, Math.max(1, panel.left), innerHeight)
        : new DOMRect(0, 0, innerWidth, Math.max(1, panel.top));
    },
  };
}
