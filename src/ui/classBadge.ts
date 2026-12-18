// The class badge shown next to a car ("B 641"), and the class texts the
// menus share: a car's class with its fitted parts, and why a locked class's
// cars can't be bought yet.

import { CAR_CLASSES, carRating, classForRating, type CarClass } from '../sim/carClass';
import type { CarDefinition } from '../sim/carStats';
import { carWithBuild } from '../sim/parts';
import type { Progress } from '../progress/progress';
import { element } from './menuKit';

export interface ClassRating {
  carClass: CarClass;
  rating: number;
}

/** The rating and class of these stats. */
export function rated(car: CarDefinition): ClassRating {
  const rating = carRating(car.stats);
  return { carClass: classForRating(rating), rating };
}

/** The car's rating and class with its fitted parts. */
export function fittedRating(car: CarDefinition, progress: Progress): ClassRating {
  return rated(car.build ? car : carWithBuild(car, progress.build(car)));
}

/** A small colored badge: the class letter, then the rating. */
export function classBadge({ carClass, rating }: ClassRating): HTMLElement {
  const badge = element('span', `class-badge class-${carClass.id.toLowerCase()}`);
  badge.setAttribute('aria-label', `Class ${carClass.id}, rating ${rating}`);
  badge.append(element('b', '', carClass.id), String(rating));
  return badge;
}

/** The class below this one, whose stage opens it, or null for the first class. */
export function classBelow(carClass: CarClass): CarClass | null {
  const index = CAR_CLASSES.indexOf(carClass);
  return index > 0 ? CAR_CLASSES[index - 1] : null;
}

/** Why a car can't be bought yet, e.g. "Win class B first", or null if its class is open. */
export function classLockText(car: CarDefinition, progress: Progress): string | null {
  const { carClass } = rated(car);
  const below = classBelow(carClass);
  if (!below || progress.isClassOpen(carClass.id)) return null;
  return `Win class ${below.id} first`;
}

/** How far the class below's stage has got, e.g. "Win every track in a class B car: 1 of 3 won". */
export function stageText(car: CarDefinition, progress: Progress): string | null {
  const { carClass } = rated(car);
  const below = classBelow(carClass);
  if (!below || progress.isClassOpen(carClass.id)) return null;
  const stage = progress.stage(below.id);
  return (
    `Class ${carClass.id} opens when you win a race on every track in a ` +
    `class ${below.id} car (Normal or Hard): ${stage.won.length} of ${stage.tracks.length} won.`
  );
}
