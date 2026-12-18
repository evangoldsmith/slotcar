// The bracket between rounds: the quarter-finals, semi-finals and final in
// three columns under their tracks, results with race times (the loser struck
// through), your next race highlighted, and beside it the placings settled so
// far, ranked by best lap, with the points each place pays.

import {
  driver,
  placings,
  playerMatch,
  playerSeed,
  ROUND_NAMES,
  roundMatches,
  type CupMatch,
  type CupRun,
} from '../../sim/cup/bracket';
import { CUP_CONFIG, ROUNDS } from '../../sim/cup/cups';
import { formatLapTime, formatPlace } from '../format';
import { button, drawing, element, screenHeader } from '../menuKit';
import { seeded, trackName, trackThumb, trophy } from './cupArt';
import { cupKicker } from './cupDraw';

export interface CupBracketContext {
  run: CupRun;
  coins: number;
  back(): void;
  next(): void;
}

function matchBox(run: CupRun, match: CupMatch): HTMLElement {
  const mine = match.a === playerSeed(run) || match.b === playerSeed(run);
  const box = element('div', 'cup-match' + (mine ? ' mine' : ''));
  const result = match.result;
  if (result) {
    const winnerFirst = result.winner === match.a;
    const [win, lose] = winnerFirst ? [match.a, match.b] : [match.b, match.a];
    const [winSide, loseSide] = winnerFirst ? [result.a, result.b] : [result.b, result.a];
    const top = element('div', 'cup-match-row win');
    top.append(
      element('span', '', seeded(driver(run, win))),
      element('span', 'time', formatLapTime(winSide.raceTime)),
    );
    const bottom = element('div', 'cup-match-row lose');
    bottom.append(
      element('span', '', seeded(driver(run, lose))),
      element('span', 'time', formatLapTime(loseSide.raceTime)),
    );
    box.append(top, bottom);
    return box;
  }
  box.append(
    element('div', 'cup-match-row', seeded(driver(run, match.a))),
    element('div', 'cup-match-row', seeded(driver(run, match.b))),
    element('div', 'cup-match-note', mine ? 'Your next race' : 'Racing alongside you'),
  );
  return box;
}

function column(run: CupRun, round: number): HTMLElement {
  const col = element('div', 'cup-col');
  const head = element('div', 'cup-col-head');
  head.append(
    trackThumb(run.tracks[round], null, 'small'),
    element('span', '', `${ROUND_NAMES[round]} · ${trackName(run.tracks[round])}`),
  );
  const list = element('div', 'cup-col-matches');
  const matches = roundMatches(run, round);
  if (matches.length > 0) list.append(...matches.map((m) => matchBox(run, m)));
  else {
    const waiting = element('div', 'cup-match waiting');
    if (round === ROUNDS - 1) {
      waiting.append('Winner of semi 1', element('br'), 'vs', element('br'), 'Winner of semi 2');
    } else waiting.append('Quarter-final winners');
    list.append(waiting);
    if (round === ROUNDS - 1) list.append(drawing('cup-col-trophy', trophy()));
  }
  col.append(head, list);
  return col;
}

export function buildCupBracket(ctx: CupBracketContext): HTMLElement[] {
  const { run } = ctx;
  const next = playerMatch(run);
  const done = next ? next.round - 1 : ROUNDS - 1;
  const head = element('div', 'cup-head');
  head.append(cupKicker(run));
  if (done >= 0)
    head.append(element('span', 'cup-through', `${ROUND_NAMES[done]}s done · you're through!`));
  const columns = element('div', 'cup-columns');
  for (let round = 0; round < ROUNDS; round++) columns.append(column(run, round));
  const aside = element('aside', 'cup-placings');
  aside.append(element('h3', '', 'Placings so far'));
  const settled = placings(run);
  if (settled.length === 0)
    aside.append(element('p', 'menu-note', 'None yet: everyone is still in.'));
  else
    aside.append(
      element('p', 'menu-note', 'Out of the cup, ranked by best lap in the round they lost.'),
    );
  for (const placing of settled) {
    const row = element('div', 'cup-placing');
    row.append(
      element('b', '', formatPlace(placing.place)),
      element('span', 'name', driver(run, placing.seed).name),
      element('span', 'lap', formatLapTime(placing.bestLap)),
      element('span', 'pts', `${placing.points} pts`),
    );
    aside.append(row);
  }
  const p = CUP_CONFIG.points;
  aside.append(
    element('p', 'cup-scale', `1st ${p[0]} · 2nd ${p[1]} · 3rd–4th ${p[2]} · 5th–8th ${p[4]} pts`),
  );
  if (next)
    aside.append(
      button(
        `Race the ${ROUND_NAMES[next.round].toLowerCase()}`,
        'big-btn primary cup-go',
        ctx.next,
      ),
    );
  const body = element('div', 'cup-bracket');
  body.append(columns, aside);
  return [screenHeader('Bracket', ctx.coins, ctx.back), head, body];
}
