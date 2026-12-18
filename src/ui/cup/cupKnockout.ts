// Knocked out: who beat you and by how much, your place out of 8 with its
// points, coins and best lap, a line on how the best-lap tie-break placed
// you, a big Retry button (same car, fresh field), and the final standings.

import {
  driver,
  opponentOf,
  placings,
  playerSeed,
  ROUND_NAMES,
  roundMatches,
  type CupRun,
  type Placing,
} from '../../sim/cup/bracket';
import { ROUNDS } from '../../sim/cup/cups';
import type { CupReward } from '../../progress/progress';
import { formatLapTime, formatPlace } from '../format';
import { button, element, screenHeader } from '../menuKit';
import { trackName } from './cupArt';
import { cupKicker } from './cupDraw';

export interface CupEndContext {
  run: CupRun;
  reward: CupReward;
  coins: number;
  retry(): void;
  cups(): void;
}

/** A labelled number, e.g. "Points / +5". */
export function statTile(label: string, value: string): HTMLElement {
  const tile = element('div', 'cup-stat');
  tile.append(element('span', 'label', label), element('span', 'value', value));
  return tile;
}

/** How the best lap set your place among those out in the same round. */
function tieBreakLine(run: CupRun, mine: Placing, all: Placing[]): string {
  const round = mine.outIn ?? ROUNDS - 1;
  const track = trackName(run.tracks[round]);
  const group = all.filter((p) => p.outIn === round);
  if (group.length < 2) return '';
  const below = group.find((p) => p.place === mine.place + 1);
  const above = group.find((p) => p.place === mine.place - 1);
  if (below) {
    return (
      `${formatPlace(mine.place)}, not ${formatPlace(below.place)}: your best ${track} lap ` +
      `(${formatLapTime(mine.bestLap)}) beat ${driver(run, below.seed).name}'s (${formatLapTime(below.bestLap)}).`
    );
  }
  if (above) {
    return (
      `${driver(run, above.seed).name}'s best ${track} lap (${formatLapTime(above.bestLap)}) ` +
      `beat yours (${formatLapTime(mine.bestLap)}), so ${formatPlace(mine.place)}.`
    );
  }
  return '';
}

function howLine(placing: Placing): string {
  if (placing.outIn === null) return 'Won the final';
  if (placing.outIn === ROUNDS - 1) return 'Lost the final';
  return `${placing.outIn === 0 ? 'QF' : 'Semi'} · ${formatLapTime(placing.bestLap)}`;
}

/** Every place, 1st to 8th, with how each got there and their points. */
export function standingsList(run: CupRun): HTMLElement {
  const list = element('div', 'cup-standings');
  for (const placing of placings(run)) {
    const who = driver(run, placing.seed);
    const row = element('div', 'cup-standing' + (who.isPlayer ? ' you' : ''));
    row.append(
      element('b', '', formatPlace(placing.place)),
      element('span', 'name', who.name),
      element('span', 'how', howLine(placing)),
      element('span', 'pts', `${placing.points} pts`),
    );
    list.append(row);
  }
  return list;
}

export function buildCupKnockout(ctx: CupEndContext): HTMLElement[] {
  const { run, reward } = ctx;
  const all = placings(run);
  const mine = all.find((p) => p.seed === playerSeed(run)) as Placing;
  const round = mine.outIn ?? 0;
  const match = roundMatches(run, round).find(
    (m) => m.a === playerSeed(run) || m.b === playerSeed(run),
  );
  const result = match?.result;
  const rival = match ? driver(run, opponentOf(match, playerSeed(run))) : null;
  const margin =
    result && match ? Math.abs(result.a.raceTime - result.b.raceTime).toFixed(2) : '0.00';

  const left = element('div', 'cup-out-main');
  const head = element('div', 'cup-head');
  head.append(
    cupKicker(run, ROUND_NAMES[round]),
    element('h2', 'cup-shout', 'Knocked out'),
    element(
      'p',
      'cup-out-line',
      `${rival?.name ?? 'Your rival'} beat you by ${margin} s at ${trackName(run.tracks[round])}`,
    ),
  );
  const card = element('div', 'cup-out-card');
  const badge = element('div', 'cup-place-badge');
  badge.append(element('b', '', formatPlace(mine.place)), element('span', '', 'of 8'));
  const tiles = element('div', 'cup-stats three');
  tiles.append(
    statTile('Points', `+${reward.points}`),
    statTile('Coins', `+${reward.coins.toLocaleString('en-US')}`),
    statTile('Best lap', formatLapTime(mine.bestLap)),
  );
  card.append(badge, tiles);
  const tie = tieBreakLine(run, mine, all);
  const note = element(
    'p',
    'cup-note',
    [tie, `Win the final to open the next class.`].filter(Boolean).join(' '),
  );
  const buttons = element('div', 'cup-buttons');
  buttons.append(
    button('Retry cup', 'big-btn primary cup-retry', ctx.retry),
    button('Cups', 'big-btn', ctx.cups),
  );
  left.append(
    head,
    card,
    note,
    buttons,
    element('p', 'menu-note', 'Retry: same car, a fresh field of rivals, straight to the draw.'),
  );

  const aside = element('aside', 'cup-placings');
  const final = roundMatches(run, ROUNDS - 1)[0];
  aside.append(element('h3', '', 'Final standings'), standingsList(run));
  if (final?.result) {
    const loser = opponentOf(final, final.result.winner);
    aside.append(
      element(
        'p',
        'menu-note',
        `The final: ${driver(run, final.result.winner).name} beat ${driver(run, loser).name} at ${trackName(run.tracks[ROUNDS - 1])}.`,
      ),
    );
  }
  const body = element('div', 'cup-out');
  body.append(left, aside);
  return [screenHeader('Cup over', ctx.coins, ctx.cups), body];
}
