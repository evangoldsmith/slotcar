// Choosing the car for a cup: the car on the turntable (the 3D view behind
// the page draws it, see render/garageScene.ts), its stats, and a strip of
// every car. Only an owned car of the cup's class can enter; another car of
// the class can be looked at, with the way to the garage to buy it.

import type { CarClassId } from '../../sim/carClass';
import type { CarDefinition } from '../../sim/carStats';
import type { CupDefinition } from '../../sim/cup/cups';
import { PARTS, upgradeCount } from '../../sim/parts';
import { STAT_MAX } from '../../sim/tuning';
import type { Progress } from '../../progress/progress';
import { classLockText, fittedRating } from '../classBadge';
import { button, element, iconButton } from '../menuKit';
import type { Pick } from '../menus';
import { carStatusText, coinBadge } from '../unlocks';
import { box, carPicture, classLetter, cupChip } from './cupArt';
import { cupHeader, cupScreen, mainButton } from './cupScreen';

export interface CupCarContext {
  cup: CupDefinition;
  classId: CarClassId;
  cars: readonly CarDefinition[];
  progress: Progress;
  car: CarDefinition;
  /** The car as the player races it. */
  fitted(car: CarDefinition): Pick;
  portrait(pick: Pick): string;
  /** Turns the car by hand, radians. */
  turn(radians: number): void;
  pick(car: CarDefinition): void;
  back(): void;
  openGarage(car: CarDefinition): void;
  next(): void;
}

/** How far a drag across the stage turns the car, radians per CSS pixel. */
const DRAG_TURN = 0.01;

/** Cars of the class, with the parts now fitted: the ones that can be shown, owned or not. */
export function carsForClass(
  cars: readonly CarDefinition[],
  classId: CarClassId,
  progress: Progress,
): CarDefinition[] {
  return cars.filter((car) => fittedRating(car, progress).carClass.id === classId);
}

function buildStage(context: CupCarContext, choices: readonly CarDefinition[]): HTMLElement {
  const stage = element('div', 'cup-stage');
  let lastX: number | null = null;
  stage.addEventListener('pointerdown', (e) => {
    lastX = e.clientX;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (lastX === null) return;
    context.turn((e.clientX - lastX) * DRAG_TURN);
    lastX = e.clientX;
  });
  const drop = () => (lastX = null);
  stage.addEventListener('pointerup', drop);
  stage.addEventListener('pointercancel', drop);
  if (choices.length < 2) return box('cup-stage-row', stage);
  const step = (by: number) => {
    const index = choices.indexOf(context.car) + by + choices.length;
    context.pick(choices[index % choices.length]);
  };
  const arrow = (label: string, path: string, by: number) =>
    iconButton(
      label,
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`,
      () => step(by),
    );
  return box(
    'cup-stage-row',
    arrow('Previous car', 'M15 5l-7 7 7 7', -1),
    stage,
    arrow('Next car', 'M9 5l7 7-7 7', 1),
  );
}

function statBar(name: string, value: number): HTMLElement {
  const fill = element('i');
  fill.style.width = `${(value / STAT_MAX) * 100}%`;
  return box(
    'cup-stat',
    box('cup-stat-name', element('span', '', name), element('span', '', String(value))),
    box('cup-bar', fill),
  );
}

function carPanel(context: CupCarContext): HTMLElement {
  const { car, classId, progress } = context;
  const { stats, build } = context.fitted(car).car;
  const owned = progress.ownsCar(car);
  const upgrades = upgradeCount(build ?? {});
  const note = owned
    ? `${upgrades} of ${PARTS.upgradeLimit} upgrades fitted`
    : (classLockText(car, progress) ?? carStatusText(car, progress));
  return box(
    'cup-panel cup-car-panel',
    element('h3', '', car.name),
    box('cup-rating', classLetter(classId), `Rating ${fittedRating(car, progress).rating}`),
    statBar('Speed', stats.speed),
    statBar('Acceleration', stats.acceleration),
    statBar('Handling', stats.handling),
    element('p', 'cup-car-note', note),
    owned
      ? mainButton('Meet the drivers', context.next)
      : mainButton('Open the garage', () => context.openGarage(car)),
  );
}

function carStrip(context: CupCarContext, choices: readonly CarDefinition[]): HTMLElement {
  return box(
    'cup-strip',
    ...context.cars.map((car) => {
      const { carClass, rating } = fittedRating(car, context.progress);
      const allowed = choices.includes(car);
      const card = button('', 'cup-strip-car', () => context.pick(car));
      card.disabled = !allowed;
      card.setAttribute('aria-pressed', String(car === context.car));
      card.classList.toggle('not-owned', !context.progress.ownsCar(car));
      const label = !allowed
        ? `${car.shortName} · Class ${carClass.id}`
        : context.progress.ownsCar(car)
          ? `${car.shortName} ${rating}`
          : `${car.shortName} · Not owned`;
      card.append(
        carPicture(context.portrait(context.fitted(car)), 'cup-car-picture'),
        element('span', '', label),
      );
      return card;
    }),
  );
}

export function buildCupCar(context: CupCarContext): HTMLElement {
  const choices = carsForClass(context.cars, context.classId, context.progress);
  return cupScreen(
    'cup-car',
    null,
    cupHeader(
      'Choose your car',
      context.back,
      cupChip(context.cup, context.classId),
      coinBadge('span', context.progress.coins),
    ),
    box('cup-car-main', buildStage(context, choices), carPanel(context)),
    carStrip(context, choices),
  );
}
