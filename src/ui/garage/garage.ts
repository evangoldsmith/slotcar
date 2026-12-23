// The garage screen: a workbench with the chosen car on a cutting mat. On the
// Parts tab, labels point at the car's six part slots and a drawer holds the
// slot's parts; on the Paint tab the car stands among paint pots with the other
// cars on a shelf behind it. Picking a part shows it on the car and in its
// stats before you buy it, and the test drive takes that preview. The 3D bench
// is render/workbench/; this file holds the screen's state, asks the bench
// where things are on screen and has garageLayout.ts place the labels there.

import type { WebGLRenderer } from 'three';
import type { WorkbenchScene } from '../../render/workbench/workbenchScene';
import type { Build, CarDefinition } from '../../sim/carStats';
import {
  buildStats,
  carWithBuild,
  findPart,
  isBuildAllowed,
  PARTS,
  upgradeCount,
  withPart,
  type SlotId,
} from '../../sim/parts';
import type { Progress } from '../../progress/progress';
import { rated, stageText } from '../classBadge';
import { byId } from '../dom';
import { BACK_ICON } from '../menuArt';
import { button, element, iconButton } from '../menuKit';
import { PALETTE, type PaintStore } from '../paints';
import { coinBadge } from '../unlocks';
import { createCarPanel } from './carPanel';
import {
  benchScale,
  isShortPhone,
  paintToolsTop,
  placeLabels,
  potButtons,
  shelfButtons,
  windowShape,
  type Box,
} from './garageLayout';
import { createDriveButtons } from './driveButtons';
import { createPaintView, openPot, type PaintTarget } from './paintView';
import { createPartsView } from './partsView';
import { createShelf, createShelfView } from './shelfView';

/** How far a drag across the bench turns the car, radians per CSS pixel. */
const DRAG_TURN_PER_PIXEL = 0.01;
/** Space between the header, the car card and the shelf's name tags, px. */
const CARD_GAP = 6;
/** Space between the class note and the drawer, whose upgrade count sticks out on top, px. */
const NOTE_GAP = 22;
/** Space the labels keep from the header, the drawer and the window's sides, px. */
const LABEL_MARGIN = 10;
/** Wide windows lower than this leave out the parts' descriptions, px. */
const LOW_WINDOW = 620;
/** Shelf cars nearer together than this have only their name on the tag, px. */
const WIDE_TAG = 150;
/** A bench drawn smaller than this has no room for the names on the part labels. */
const NAMED_LABELS_SCALE = 0.75;

export interface GarageActions {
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
  /** Draws the bench, then moves the lines and buttons to where it put things. */
  frame(renderer: WebGLRenderer, dt: number): void;
}

type Tab = 'parts' | 'paint';
const TABS: readonly { id: Tab; name: string }[] = [
  { id: 'parts', name: 'Parts' },
  { id: 'paint', name: 'Paint' },
];

/** `openWorkbench` builds the 3D bench, the first time the garage opens. */
export function createGarage(
  cars: readonly CarDefinition[],
  paints: PaintStore,
  progress: Progress,
  openWorkbench: () => WorkbenchScene,
  actions: GarageActions,
): Garage {
  const root = byId('garage');
  let bench: WorkbenchScene | null = null;
  let selected = cars[0];
  const shelf = createShelf(cars, selected);
  let open = false;
  let tab: Tab = 'parts';
  let slot: SlotId = PARTS.slots[0].id;
  let target: PaintTarget = 'body';
  /** The part being looked at in the slot; undefined while it is the fitted one. */
  let looking: string | null | undefined;
  /** What the shelf shows, so its cars are only rebuilt when they change. */
  let shelfShown = '';
  /** The window and content the labels were last placed for; '' to place them again. */
  let placedFor = '';

  // Clicks must not count as throttle presses or keep focus.
  root.addEventListener('click', (e) => {
    const pressed = (e.target as Element).closest('button');
    if (pressed && e.detail) pressed.blur();
  });

  const stage = createStage((radians) => bench?.turnBy(radians));
  const header = element('div', 'garage-top');
  const tabs = element('div', 'garage-switch');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Garage tabs');
  const tabButtons = TABS.map(({ id, name }) => {
    const el = button(name, '', () => {
      tab = id;
      looking = undefined;
      show();
    });
    el.setAttribute('role', 'tab');
    return el;
  });
  tabs.append(...tabButtons);
  const coins = element('div', 'garage-coins');
  header.append(iconButton('Close garage', BACK_ICON, actions.close), tabs, coins);

  const testDrive = () => {
    const preview = previewBuild();
    actions.testDrive(selected, isBuildAllowed(preview) ? preview : fittedBuild());
  };
  const raceOrBuy = () => {
    if (progress.ownsCar(selected)) actions.race(selected);
    else if (progress.buyCar(selected)) {
      actions.sound('purchase');
      show();
    }
  };
  const partsDrive = createDriveButtons(testDrive, raceOrBuy);
  const paintDrive = createDriveButtons(testDrive, raceOrBuy);
  const carPanel = createCarPanel((by) => {
    const next = (cars.indexOf(selected) + by + cars.length) % cars.length;
    select(cars[next]);
  });
  const stageNote = element('p', 'garage-stage-note');
  const partsView = createPartsView(
    {
      pickSlot(next) {
        slot = next;
        looking = undefined;
        show();
      },
      pickPart(partId) {
        looking = partId === (fittedBuild()[slot] ?? null) ? undefined : partId;
        show();
      },
      act: buyOrFit,
    },
    partsDrive.root,
  );
  const paintView = createPaintView(
    (next) => {
      target = next;
      show();
    },
    (change) => {
      paints.set(selected, { ...paints.get(selected), ...change });
      show();
    },
    paintDrive.root,
  );
  const shelfView = createShelfView(select, (by) => {
    if (bench) shelf.turnPage(by, bench.shelfSize);
    show();
  });
  const paintLayer = element('div', 'garage-layer');
  paintLayer.append(shelfView.root, paintView.pots, paintView.tools);
  const partsLayer = element('div', 'garage-layer');
  partsLayer.append(partsView.pins, partsView.drawer);
  root.replaceChildren(stage, partsLayer, paintLayer, header, carPanel.root, stageNote);

  const fittedBuild = () => progress.build(selected);
  const previewBuild = (): Build =>
    looking === undefined ? fittedBuild() : withPart(fittedBuild(), slot, looking);
  const lookingAt = () => (looking === undefined ? (fittedBuild()[slot] ?? null) : looking);
  const shown = (car: CarDefinition, build: Build) => ({ car, paint: paints.get(car), build });

  function select(car: CarDefinition): void {
    shelf.swap(selected, car);
    selected = car;
    looking = undefined;
    show();
  }

  /** Buys the part being looked at if it isn't owned yet, and fits it. */
  function buyOrFit(): void {
    const partId = lookingAt();
    const owned = partId === null || progress.ownsPart(selected, partId);
    const done = owned
      ? progress.fitPart(selected, slot, partId)
      : progress.buyPart(selected, slot, partId);
    if (!done) return;
    if (!owned) actions.sound('purchase');
    actions.sound('install');
    looking = undefined;
    show();
  }

  /** What the drawer's main button does with the part being looked at, or why it can't. */
  function partAction(): { text: string; enabled: boolean } {
    const blocked = (text: string) => ({ text, enabled: false });
    const ready = (text: string) => ({ text, enabled: true });
    const partId = lookingAt();
    if (partId === (fittedBuild()[slot] ?? null)) return blocked('Fitted');
    if (!progress.ownsCar(selected)) return blocked('Buy the car first');
    if (!isBuildAllowed(previewBuild())) return blocked(`${PARTS.upgradeLimit} upgrades at most`);
    if (partId === null) return ready('Fit the stock part');
    if (progress.ownsPart(selected, partId)) return ready('Fit this part');
    const price = findPart(slot, partId)?.price ?? 0;
    const short = price - progress.coins;
    if (short > 0) return blocked(`Need ${short.toLocaleString('en-US')} more`);
    return ready(`Buy and fit · ${price.toLocaleString('en-US')}`);
  }

  /** Brings the bench and every part of the page up to date with the state above. */
  function show(): void {
    if (!bench) return;
    const fitted = fittedBuild();
    const preview = previewBuild();
    const paint = paints.get(selected);
    bench.showCar(shown(selected, preview));
    bench.showPots(
      PALETTE.map(({ color }) => color),
      openPot({ paint, target }),
    );
    bench.setView(tab, target === 'number');
    showShelf();

    root.dataset.tab = tab;
    root.dataset.target = target;
    setLayer(partsLayer, tab === 'parts');
    setLayer(paintLayer, tab === 'paint');
    tabButtons.forEach((el, i) => el.setAttribute('aria-selected', String(TABS[i].id === tab)));
    coins.replaceChildren(coinBadge('span', progress.coins, true));
    const previewCar = carWithBuild(selected, preview);
    carPanel.update({
      car: previewCar,
      now: {
        stats: buildStats(selected.stats, fitted),
        rated: rated(carWithBuild(selected, fitted)),
      },
      next: { stats: buildStats(selected.stats, preview), rated: rated(previewCar) },
    });
    for (const drive of [partsDrive, paintDrive]) drive.update(selected, progress);
    const note = progress.ownsCar(selected) ? null : stageText(selected, progress);
    stageNote.hidden = note === null;
    stageNote.textContent = note ?? '';
    partsView.update({
      fitted,
      slot,
      looking: lookingAt(),
      owns: (partId) => progress.ownsPart(selected, partId),
      action: partAction(),
      upgrades: { now: upgradeCount(fitted), next: upgradeCount(preview) },
    });
    paintView.update({ paint, target });
    placedFor = '';
  }

  function showShelf(): void {
    if (!bench) return;
    const onShelf = shelf.visible(bench.shelfSize);
    shelfView.update(onShelf, progress);
    const cars = onShelf.map((car) => shown(car, progress.build(car)));
    const key = JSON.stringify(cars.map(({ car, paint, build }) => [car.id, paint, build]));
    if (key === shelfShown) return;
    shelfShown = key;
    bench.showShelf(cars);
  }

  /** Places every label and button for this window; the bench has to be drawn first. */
  function place(scene: WorkbenchScene): void {
    const window = { width: innerWidth, height: innerHeight };
    const shape = windowShape(window);
    root.dataset.shape = shape;
    root.classList.toggle('short', isShortPhone(window));
    root.classList.toggle('low', shape === 'wide' && window.height < LOW_WINDOW);
    root.classList.toggle(
      'icon-labels',
      shape !== 'tall' && benchScale(shape, window) < NAMED_LABELS_SCALE,
    );
    if (scene.shelfSize !== shelfView.count()) showShelf();

    const tags = shelfButtons(shape, window, scene.shelfSpots(), shelfView.tagHeight());
    root.classList.toggle('small-tags', tags[0]?.width < WIDE_TAG);
    shelfView.place(tags);
    const pots = potButtons(shape, window, scene.potSpots());
    paintView.place(pots, window.width);
    const toolsTop = paintToolsTop(shape, window, pots, paintView.tools.offsetHeight);
    paintView.tools.style.top = `${toolsTop}px`;

    const headerEnd = header.offsetTop + header.offsetHeight;
    const shelfEnd = Math.max(...tags.map((tag) => tag.top + tag.height));
    const cardWish = (shape === 'tall' && tab === 'parts' ? headerEnd : shelfEnd) + CARD_GAP;
    // In a wide window the tools and the drawer cross the card's column, so it ends over them.
    const underCard = tab === 'paint' ? toolsTop : partsView.drawer.offsetTop;
    const cardLimit = shape === 'wide' ? underCard : window.height;
    const cardRoom = () => cardLimit - 2 * CARD_GAP - carPanel.root.offsetHeight;
    root.classList.remove('small-card');
    root.classList.toggle('small-card', cardWish > cardRoom());
    const cardTop = Math.max(headerEnd + CARD_GAP, Math.min(cardWish, cardRoom()));
    const card = { ...boxOf(carPanel.root), top: cardTop };
    carPanel.root.style.translate = `0 ${cardTop}px`;

    // Under the car card on a phone, else over the drive buttons and the pots.
    const potsTop = Math.min(...pots.map((pot) => pot.top));
    const buttonsTop = tab === 'paint' ? Math.min(toolsTop, potsTop) : partsView.drawer.offsetTop;
    const noteTop =
      shape === 'tall'
        ? cardTop + card.height + 2 * CARD_GAP
        : buttonsTop - stageNote.offsetHeight - NOTE_GAP;
    stageNote.style.translate = `0 ${noteTop}px`;

    const { drawer } = partsView;
    const labelsTop =
      shape !== 'tall'
        ? headerEnd
        : stageNote.offsetHeight === 0
          ? cardTop + card.height
          : noteTop + stageNote.offsetHeight;
    // Beside the drawer on a phone held sideways, else over it.
    const labelsRight = shape === 'side' ? drawer.offsetLeft : window.width;
    const labelsEnd = shape === 'side' ? window.height : drawer.offsetTop;
    const middle = (card.left + card.width + labelsRight) / 2;
    scene.shiftParts(shape === 'side' ? middle - window.width / 2 : 0);
    partsView.place(
      placeLabels({
        shape,
        window,
        spots: scene.restingPartSpots(),
        labels: partsView.labelSizes(),
        free: {
          left: LABEL_MARGIN,
          top: labelsTop + LABEL_MARGIN,
          width: labelsRight - 2 * LABEL_MARGIN,
          height: labelsEnd - labelsTop - 2 * LABEL_MARGIN,
        },
        card,
      }),
    );
  }

  return {
    open(carId) {
      open = true;
      bench ??= openWorkbench();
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
    frame(renderer, dt) {
      if (!bench) return;
      bench.render(renderer, dt);
      const window = `${innerWidth} ${innerHeight}`;
      if (placedFor !== window) {
        place(bench);
        placedFor = window;
      }
      if (tab === 'parts') partsView.follow(bench.partSpots());
    },
  };
}

/** The open bench behind everything: dragging across it turns the car. */
function createStage(turn: (radians: number) => void): HTMLElement {
  const stage = element('div', 'garage-stage');
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', 'Your car on a workbench. Drag to turn it.');
  let dragX: number | null = null;
  stage.addEventListener('pointerdown', (e) => {
    dragX = e.clientX;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    turn((e.clientX - dragX) * DRAG_TURN_PER_PIXEL);
    dragX = e.clientX;
  });
  const endDrag = () => {
    dragX = null;
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  return stage;
}

/** Shows or hides one tab's things; hidden ones can't be focused or read out, also while they fade. */
function setLayer(layer: HTMLElement, visible: boolean): void {
  layer.classList.toggle('away', !visible);
  layer.inert = !visible;
  layer.setAttribute('aria-hidden', String(!visible));
}

const boxOf = (el: HTMLElement): Box => ({
  left: el.offsetLeft,
  top: el.offsetTop,
  width: el.offsetWidth,
  height: el.offsetHeight,
});
