// The four drivers before race 1: a card each with their car, driving style
// and skill, the cup's three tracks in order, and what each place pays.

import { findCup } from '../../sim/cup/cups';
import type { CupRun } from '../../sim/cup/cupRun';
import type { CupDriver } from '../../sim/cup/field';
import { formatPlace } from '../format';
import { element } from '../menuKit';
import {
  box,
  carPicture,
  cupChip,
  icon,
  numberChip,
  personalityTag,
  rays,
  stars,
  trackName,
  trackPicture,
} from './cupArt';
import { cupHeader, cupScreen, mainButton } from './cupScreen';

export interface CupDriversContext {
  run: CupRun;
  portrait(driver: CupDriver): string;
  back(): void;
  start(): void;
}

function driverCard(driver: CupDriver, lane: number, picture: string): HTMLElement {
  const top = box(
    'cup-driver-top',
    rays(),
    carPicture(picture, 'cup-car-picture', driver.car.name),
    numberChip(driver),
  );
  top.style.setProperty('--paint', driver.paint.body);
  const nickname = driver.nickname ? ` · “${driver.nickname}”` : '';
  return box(
    'cup-panel cup-driver' + (driver.isPlayer ? ' you' : ''),
    top,
    box(
      'cup-driver-text',
      element('h3', '', driver.name),
      element('p', '', driver.car.shortName + nickname),
      driver.isPlayer
        ? box('cup-driver-style', element('span', 'cup-lane', `Lane ${lane + 1}`))
        : box('cup-driver-style', personalityTag(driver.personality), stars(driver.stars)),
    ),
  );
}

function route(run: CupRun): HTMLElement {
  return box(
    'cup-panel cup-route',
    ...run.tracks.flatMap((id, i) => {
      const leg = box(
        'cup-leg',
        trackPicture(id),
        box('', element('small', '', `Race ${i + 1}`), element('b', '', trackName(id))),
      );
      return i === 0 ? [leg] : [icon('next'), leg];
    }),
  );
}

export function buildCupDrivers({ run, portrait, back, start }: CupDriversContext): HTMLElement {
  const pays = run.points.map((points, i) =>
    box('cup-pay', formatPlace(i + 1), element('b', `place-${i + 1}`, String(points))),
  );
  return cupScreen(
    'cup-drivers',
    run.cupId,
    cupHeader('The drivers', back, cupChip(findCup(run.cupId), run.classId)),
    box('cup-grid', ...run.drivers.map((d, lane) => driverCard(d, lane, portrait(d)))),
    route(run),
    box(
      'cup-foot',
      box('cup-note cup-pays', element('b', '', 'Points per race'), ...pays),
      mainButton('Start race 1', start),
    ),
  );
}
