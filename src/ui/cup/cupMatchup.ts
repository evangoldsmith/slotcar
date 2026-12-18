// The round intro: you against this round's rival, side by side with seed,
// lane, rating, car and how each got here, then the track, the laps and the
// Race button.

import { carRating } from '../../sim/carClass';
import {
  driver,
  opponentOf,
  playerSeed,
  ROUND_NAMES,
  type CupMatch,
  type CupRun,
} from '../../sim/cup/bracket';
import type { CupDriver } from '../../sim/cup/field';
import { carIcon } from '../carArt';
import { formatLapTime } from '../format';
import { button, element, screenHeader } from '../menuKit';
import { trackBlurb } from '../trackArt';
import { findTrack } from '../../sim/tracks';
import { fullName, levelBadge, personalityTag, stars, trackName, trackThumb } from './cupArt';
import { cupKicker } from './cupDraw';

export interface CupMatchupContext {
  run: CupRun;
  match: CupMatch;
  coins: number;
  back(): void;
  race(): void;
}

/** How the driver got to this round, e.g. "QF: beat Niki Lowder · best lap 0:16.02". */
function pathLine(run: CupRun, seed: number, round: number): string {
  if (round === 0) return seed === playerSeed(run) ? 'Your build, your paint' : `Seed ${seed} of 8`;
  const last = run.matches.find(
    (m) => m.round === round - 1 && m.result && (m.a === seed || m.b === seed),
  );
  if (!last?.result) return '';
  const side = last.a === seed ? last.result.a : last.result.b;
  const beaten = driver(run, opponentOf(last, seed)).name;
  return `${round === 1 ? 'QF' : 'SF'}: beat ${beaten} · best lap ${formatLapTime(side.bestLap)}`;
}

function side(run: CupRun, who: CupDriver, lane: number, round: number): HTMLElement {
  const card = element('div', 'cup-side' + (who.isPlayer ? ' you' : ''));
  const top = element('div', 'cup-side-top');
  top.append(
    element('span', '', `Seed ${who.seed} · Lane ${lane}`),
    who.isPlayer
      ? element('span', '', `Rating ${carRating(who.car.stats)}`)
      : levelBadge(run.classId),
  );
  const paint = element('div', 'cup-side-paint');
  paint.style.background = who.paint.body;
  paint.append(carIcon(who.car), element('span', 'cup-number', '#' + who.paint.number));
  const car = element('span', 'cup-side-car', who.car.name);
  if (!who.isPlayer)
    car.append(' · Skill ', stars(who.stars), ' ', personalityTag(who.personality));
  card.append(
    top,
    paint,
    element('span', 'cup-side-name', who.isPlayer ? 'You' : fullName(who)),
    car,
    element('span', 'cup-side-path', pathLine(run, who.seed, round)),
  );
  return card;
}

export function buildCupMatchup(ctx: CupMatchupContext): HTMLElement[] {
  const { run, match } = ctx;
  const round = match.round;
  const head = element('div', 'cup-head center');
  head.append(cupKicker(run), element('h2', 'cup-shout', ROUND_NAMES[round]));
  const versus = element('div', 'cup-versus');
  versus.append(
    side(run, driver(run, match.a), 1, round),
    element('span', 'cup-vs', 'VS'),
    side(run, driver(run, match.b), 2, round),
  );
  const trackId = run.tracks[round];
  const strip = element('div', 'cup-track-strip');
  const text = element('div', 'cup-track-text');
  const after =
    round < 2
      ? ` Win to race the ${ROUND_NAMES[round + 1].toLowerCase()}.`
      : ' Win it and the cup is yours.';
  text.append(
    element('b', '', `${trackName(trackId)} · ${run.laps} laps`),
    element('span', '', trackBlurb(findTrack(trackId)) + '.' + after),
  );
  strip.append(
    trackThumb(trackId, null, 'wide'),
    text,
    button('Race', 'big-btn primary cup-race', ctx.race),
  );
  return [screenHeader(`Round ${round + 1} of 3`, ctx.coins, ctx.back), head, versus, strip];
}
