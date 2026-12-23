// The draw: the cup's field of 8 as cards (seed, rating, car in its paint,
// name, build and skill stars), the three rounds' tracks, who you race first,
// and the button on to that race.

import { carRating, classForRating } from '../../sim/carClass';
import { findCup } from '../../sim/cup/cups';
import { opponentOf, playerMatch, playerSeed, type CupRun } from '../../sim/cup/bracket';
import type { CupDriver } from '../../sim/cup/field';
import { carIcon } from '../carArt';
import { classBadge } from '../classBadge';
import { button, element, screenHeader } from '../menuKit';
import {
  fullName,
  levelBadge,
  personalityTag,
  ROUND_TAGS,
  stars,
  trackName,
  trackThumb,
} from './cupArt';

export interface CupDrawContext {
  run: CupRun;
  coins: number;
  back(): void;
  next(): void;
}

/** "Pinecone Cup · Class A", the line above each cup screen's title. */
export function cupKicker(run: CupRun, extra = ''): HTMLElement {
  const text = `${findCup(run.cupId).name} · Class ${run.classId}` + (extra ? ` · ${extra}` : '');
  return element('p', 'cup-kicker', text);
}

/** The three rounds as chips with their tracks; `current` is highlighted. */
export function roundChips(run: CupRun, current: number): HTMLElement {
  const row = element('div', 'cup-round-chips');
  run.tracks.forEach((trackId, round) => {
    const chip = element('span', 'cup-round-chip' + (round === current ? ' current' : ''));
    chip.append(trackThumb(trackId, null, 'tiny'), `${ROUND_TAGS[round]} · ${trackName(trackId)}`);
    row.append(chip);
  });
  return row;
}

function driverCard(driver: CupDriver, classId: string): HTMLElement {
  const card = element('div', 'cup-driver' + (driver.isPlayer ? ' you' : ''));
  const top = element('div', 'cup-driver-top');
  const rating = carRating(driver.car.stats);
  top.append(
    element('span', 'cup-seed', `Seed ${driver.seed}`),
    driver.isPlayer
      ? classBadge({ carClass: classForRating(rating), rating })
      : levelBadge(classId),
  );
  const paint = element('div', 'cup-driver-paint');
  paint.style.background = driver.paint.body;
  paint.append(carIcon(driver.car), element('span', 'cup-number', '#' + driver.paint.number));
  const skill = element('span', 'cup-driver-skill');
  if (driver.isPlayer) skill.append('Your build');
  else skill.append('Skill ', stars(driver.stars), ' ', personalityTag(driver.personality));
  card.append(
    top,
    paint,
    element('span', 'cup-driver-name', driver.isPlayer ? 'You' : driver.name),
    element(
      'span',
      'cup-driver-car',
      driver.car.name +
        (driver.build && driver.build.name !== 'Stock' ? ' · ' + driver.build.name : ''),
    ),
    skill,
  );
  return card;
}

export function buildCupDraw(ctx: CupDrawContext): HTMLElement[] {
  const { run } = ctx;
  const head = element('div', 'cup-head');
  head.append(cupKicker(run), roundChips(run, 0));
  const grid = element('div', 'cup-field');
  for (const driver of run.drivers) grid.append(driverCard(driver, run.classId));
  const match = playerMatch(run);
  const foot = element('div', 'cup-foot-row');
  if (match) {
    const rival = run.drivers[opponentOf(match, playerSeed(run)) - 1];
    const line = element('p', 'cup-foot-text');
    line.append(
      'Quarter-final: ',
      element('b', '', `you vs ${fullName(rival)}`),
      ` (seed ${rival.seed}) · lose once and you're out`,
    );
    foot.append(line, button('Race the quarter-final', 'big-btn primary cup-go', ctx.next));
  }
  return [screenHeader('Meet the field', ctx.coins, ctx.back), head, grid, foot];
}
