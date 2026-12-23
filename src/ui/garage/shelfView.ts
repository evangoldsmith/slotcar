// The shelf behind the bench, seen on the Paint tab: every car but the one on
// the mat, a few at a time, each a button with a name tag. Picking one swaps
// it with the car on the mat, so the others keep their places.

import type { CarDefinition } from '../../sim/carStats';
import type { Progress } from '../../progress/progress';
import { classLockText, fittedRating } from '../classBadge';
import { BACK_ICON, FORWARD_ICON } from '../menuArt';
import { button, element, iconButton } from '../menuKit';
import { formatCoins } from '../unlocks';
import type { Box } from './garageLayout';

/** Room between the shelf's arrows and its first and last car, px. */
const ARROW_GAP = 12;

export interface Shelf {
  /** Takes `next` off the shelf and puts `current` in its place. */
  swap(current: CarDefinition, next: CarDefinition): void;
  /** Turns to the next (1) or previous (-1) few cars, `size` at a time. */
  turnPage(by: 1 | -1, size: number): void;
  /** The cars to show when `size` fit. */
  visible(size: number): CarDefinition[];
}

/** The order of the cars on the shelf, and how far along it the player has looked. */
export function createShelf(cars: readonly CarDefinition[], onMat: CarDefinition): Shelf {
  const order = cars.filter((car) => car !== onMat);
  let first = 0;
  return {
    swap(current, next) {
      const place = order.indexOf(next);
      if (place >= 0) order[place] = current;
    },
    turnPage(by, size) {
      const pages = Math.ceil(order.length / size);
      const page = (Math.floor(first / size) + by + pages) % pages;
      first = page * size;
    },
    visible: (size) =>
      Array.from(
        { length: Math.min(size, order.length) },
        (_, i) => order[(first + i) % order.length],
      ),
  };
}

export interface ShelfView {
  readonly root: HTMLElement;
  update(cars: readonly CarDefinition[], progress: Progress): void;
  /** How many cars it shows. */
  count(): number;
  tagHeight(): number;
  place(boxes: readonly Box[]): void;
}

export function createShelfView(
  pick: (car: CarDefinition) => void,
  turnPage: (by: 1 | -1) => void,
): ShelfView {
  const root = element('div', 'garage-shelf');
  const cars = element('div');
  cars.setAttribute('role', 'group');
  cars.setAttribute('aria-label', 'Cars on the shelf');
  const back = iconButton('Earlier cars', BACK_ICON, () => turnPage(-1));
  const on = iconButton('More cars', FORWARD_ICON, () => turnPage(1));
  root.append(cars, back, on);

  return {
    root,
    update(shown, progress) {
      cars.replaceChildren(
        ...shown.map((car) => {
          const owned = progress.ownsCar(car);
          const { carClass, rating } = fittedRating(car, progress);
          const note = owned
            ? `${carClass.id} ${rating}`
            : (classLockText(car, progress) ?? formatCoins(progress.price(car) ?? 0));
          const spot = button('', 'garage-shelf-car' + (owned ? '' : ' locked'), () => pick(car));
          spot.setAttribute('aria-label', `${car.name}, ${owned ? `class ${note}` : note}`);
          const tag = element('span', 'garage-shelf-tag', car.shortName);
          tag.append(element('span', 'garage-shelf-note', note));
          spot.append(tag);
          return spot;
        }),
      );
    },
    count: () => cars.childElementCount,
    tagHeight: () => cars.querySelector<HTMLElement>('.garage-shelf-tag')?.offsetHeight ?? 0,
    place(boxes) {
      [...cars.children].forEach((child, i) => {
        const box = boxes[i];
        if (!box || !(child instanceof HTMLElement)) return;
        child.style.translate = `${box.left}px ${box.top}px`;
        child.style.width = `${box.width}px`;
        child.style.height = `${box.height}px`;
      });
      const [first, last] = [boxes[0], boxes[boxes.length - 1]];
      if (!first || !last) return;
      const y = first.top + ARROW_GAP;
      back.style.translate = `${first.left - ARROW_GAP - back.offsetWidth}px ${y}px`;
      on.style.translate = `${last.left + last.width + ARROW_GAP}px ${y}px`;
    },
  };
}
