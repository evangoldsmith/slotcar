// The garage screen ("Workshop"): the car list on the left, the chosen car
// turning on the 3D turntable in the middle with its stats below, and a panel
// on the right with two tabs: Paint (colors and number) and Parts (six slots,
// each with a stock part and upgrades to buy and fit). Picking a part shows
// it on the stat bars and on the car before you buy it, and the test track
// drives that preview. The turntable itself is render/garageScene.ts; this
// file holds the screen's state and builds the DOM.

import type { Build, CarDefinition, CarPaint } from '../sim/carStats';
import {
  upgradeCount,
  buildStats,
  carWithBuild,
  findPart,
  isBuildAllowed,
  PARTS,
  withPart,
  type SlotId,
} from '../sim/parts';
import type { Progress } from '../progress/progress';
import { byId } from './dom';
import { classBadge, classLockText, fittedRating, rated, stageText } from './classBadge';
import { carCard, partsPanel, paintPanel, statsCard } from './garagePanels';
import { BACK_ICON } from './menuArt';
import { button, element, iconButton } from './menuKit';
import type { PaintStore } from './paints';
import { coinBadge, formatCoins } from './unlocks';

/** How far a drag across the stage turns the car, radians per CSS pixel. */
const DRAG_TURN_PER_PIXEL = 0.01;

export interface GarageActions {
  /** The shown car, its paint or its (previewed) parts changed. */
  preview(car: CarDefinition, paint: CarPaint, build: Build): void;
  /** Turn the turntable by hand, radians. */
  turn(radians: number): void;
  /** Drive the car on the test track with this build (the preview, if allowed). */
  testDrive(car: CarDefinition, build: Build): void;
  race(car: CarDefinition): void;
  close(): void;
  /** A part was fitted or bought (with `bought` true), or a car was bought. */
  sound(name: 'install' | 'purchase'): void;
}

export interface Garage {
  open(carId: string): void;
  close(): void;
  readonly isOpen: boolean;
  /** The car currently shown. */
  readonly selected: CarDefinition;
  /** The stage between the panels, where the turntable is drawn. */
  freeArea(): DOMRect;
}

type Tab = 'paint' | 'parts';

export function createGarage(
  cars: readonly CarDefinition[],
  paints: PaintStore,
  progress: Progress,
  actions: GarageActions,
): Garage {
  const root = byId('garage');
  const layout = element('div', 'garage-layout');
  root.replaceChildren(layout);
  let selected = cars[0];
  let open = false;
  let tab: Tab = 'parts';
  let slot: SlotId = PARTS.slots[0].id;
  /** The part being looked at in the slot; undefined while it is the fitted one. */
  let previewing: string | null | undefined;

  // Clicks on swatches and buttons must not count as throttle presses or keep focus.
  root.addEventListener('click', (e) => {
    const target = (e.target as Element).closest('button');
    if (target && e.detail) target.blur();
  });

  // The stage stays the same element across redraws, so a drag survives them.
  const stage = element('div', 'garage-stage');
  const stageTitle = element('div', 'stage-title');
  const hint = element('p', 'stage-hint', 'Drag to turn the car');
  stage.append(stageTitle, hint);
  let dragX: number | null = null;
  stage.addEventListener('pointerdown', (e) => {
    dragX = e.clientX;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    actions.turn((e.clientX - dragX) * DRAG_TURN_PER_PIXEL);
    dragX = e.clientX;
  });
  const endDrag = () => {
    dragX = null;
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  const fittedBuild = () => progress.build(selected);
  const previewBuild = (): Build =>
    previewing === undefined ? fittedBuild() : withPart(fittedBuild(), slot, previewing);

  function show(): void {
    actions.preview(selected, paints.get(selected), previewBuild());
    render();
  }

  function select(car: CarDefinition): void {
    selected = car;
    previewing = undefined;
    show();
  }

  function changePaint(paint: CarPaint): void {
    paints.set(selected, paint);
    show();
  }

  /** The button under the parts list: buy, fit, or why not. */
  function partAction(): HTMLButtonElement {
    const fitted = fittedBuild()[slot] ?? null;
    const target = previewing === undefined ? fitted : previewing;
    const part = target === null ? null : findPart(slot, target);
    const name = part?.name ?? 'stock part';
    const allowed = isBuildAllowed(previewBuild());
    const owned = target === null || progress.ownsPart(selected, target);
    const action = button('', 'big-btn primary part-action', () => {
      const done = owned
        ? progress.fitPart(selected, slot, target)
        : progress.buyPart(selected, slot, target as string);
      if (done) {
        if (!owned) actions.sound('purchase');
        actions.sound('install');
        previewing = undefined;
        show();
      }
    });
    const disable = (text: string) => {
      action.textContent = text;
      action.disabled = true;
      return action;
    };
    if (target === fitted) return disable(part ? `${part.name} fitted` : 'Stock part fitted');
    if (!progress.ownsCar(selected)) return disable('Buy the car first');
    if (!allowed) return disable(`${PARTS.upgradeLimit} upgrades at most`);
    if (owned) {
      action.textContent = target === null ? 'Fit the stock part' : `Fit ${name}`;
      return action;
    }
    const price = part?.price ?? 0;
    if (progress.coins < price) return disable(`Need ${formatCoins(price - progress.coins)} more`);
    action.textContent = `Buy and fit · ${formatCoins(price)}`;
    return action;
  }

  function render(): void {
    const owned = progress.ownsCar(selected);
    const fitted = fittedBuild();
    const preview = previewBuild();

    const head = element('div', 'garage-top');
    const badge = element('h2', 'title-badge small', 'Garage');
    const tabs = element('div', 'segmented garage-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Garage tabs');
    for (const [id, label] of [
      ['paint', 'Paint'],
      ['parts', 'Parts'],
    ] as const) {
      const t = button(label, 'seg', () => {
        tab = id;
        previewing = undefined;
        show();
      });
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', String(tab === id));
      t.setAttribute('aria-checked', String(tab === id));
      tabs.append(t);
    }
    head.append(
      iconButton('Close garage', BACK_ICON, actions.close),
      badge,
      tabs,
      element('div', 'spacer'),
      coinBadge('span', progress.coins),
    );

    const list = element('div', 'garage-cars');
    list.setAttribute('role', 'tablist');
    list.setAttribute('aria-label', 'Cars');
    for (const car of cars) {
      const points = upgradeCount(progress.build(car));
      const note = progress.ownsCar(car)
        ? points
          ? `Owned · ${points} upgrade${points === 1 ? '' : 's'}`
          : 'Owned'
        : null;
      const lock = classLockText(car, progress) ?? formatCoins(progress.price(car) ?? 0);
      const badge = classBadge(fittedRating(car, progress));
      list.append(carCard(car, badge, note, lock, car === selected, () => select(car)));
    }

    const names = Object.entries(preview)
      .map(([slotId, partId]) => findPart(slotId, partId)?.name)
      .filter((n): n is string => !!n);
    stageTitle.replaceChildren(
      element('h3', '', selected.name),
      element('p', '', names.length ? names.join(' · ') : 'Stock build'),
    );
    const centre = element('div', 'garage-centre');
    const previewCar = carWithBuild(selected, preview);
    const ratingNow = rated(carWithBuild(selected, fitted));
    const ratingNext = rated(previewCar);
    centre.append(
      stage,
      statsCard(
        buildStats(selected.stats, fitted),
        buildStats(selected.stats, preview),
        previewCar,
        {
          now: upgradeCount(fitted),
          next: upgradeCount(preview),
          limit: PARTS.upgradeLimit,
        },
        {
          now: classBadge(ratingNow),
          next: ratingNext.rating === ratingNow.rating ? null : classBadge(ratingNext),
        },
        ratingNext.rating - ratingNow.rating,
      ),
    );

    const panel = element('div', 'garage-panel');
    const scroll = element('div', 'garage-panel-scroll');
    if (tab === 'paint') {
      scroll.append(paintPanel(paints.get(selected), changePaint));
    } else {
      scroll.append(
        partsPanel({
          fitted,
          slot,
          previewing: previewing === undefined ? (fitted[slot] ?? null) : previewing,
          owns: (partId) => progress.ownsPart(selected, partId),
          pickSlot(next) {
            slot = next;
            previewing = undefined;
            show();
          },
          pickPart(partId) {
            previewing = partId === (fitted[slot] ?? null) ? undefined : partId;
            show();
          },
        }),
      );
    }
    const bottom = element('div', 'garage-actions');
    if (tab === 'parts') bottom.append(partAction());
    const test = button('Test track', 'big-btn', () =>
      actions.testDrive(selected, isBuildAllowed(preview) ? preview : fitted),
    );
    const race = button(owned ? 'Race' : 'Race 🔒', 'big-btn primary', () =>
      actions.race(selected),
    );
    race.disabled = !owned;
    race.title = owned ? 'Race the rival' : 'Locked: buy it, or try it on the test track';
    const row = element('div', 'garage-drive');
    row.append(test, race);
    bottom.append(row);
    const price = progress.price(selected);
    if (!owned && price !== null) {
      const short = price - progress.coins;
      const classLock = classLockText(selected, progress);
      const buy = button(
        classLock ??
          (short > 0 ? `Need ${formatCoins(short)} more` : `Buy for ${formatCoins(price)}`),
        'big-btn buy',
        () => {
          if (progress.buyCar(selected)) {
            actions.sound('purchase');
            render();
          }
        },
      );
      buy.disabled = short > 0 || classLock !== null;
      const stage = stageText(selected, progress);
      if (stage) bottom.append(element('p', 'garage-stage-note', stage));
      bottom.append(buy);
    }
    panel.append(scroll, bottom);

    layout.replaceChildren(head, list, centre, panel);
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
      const rect = stage.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 ? rect : new DOMRect(0, 0, innerWidth, innerHeight);
    },
  };
}
