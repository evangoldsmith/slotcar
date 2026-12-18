// Cup won: confetti, the big gold cup over a podium (you on top, the final's
// loser second, the better semi loser third), your road to the cup (each
// round's track, who you beat, your best lap and the margin), totals, what
// the win opened, the cup's trophy shelf, and Continue or Race again.

import { CAR_CLASSES } from '../../sim/carClass';
import { driver, opponentOf, placings, playerSeed, type CupRun } from '../../sim/cup/bracket';
import { findCup } from '../../sim/cup/cups';
import type { CupDriver } from '../../sim/cup/field';
import type { Progress } from '../../progress/progress';
import { formatLapTime } from '../format';
import { button, drawing, element, screenHeader } from '../menuKit';
import { bigTrophy, carChip, ROUND_TAGS, trackName, trackThumb, trophy } from './cupArt';
import { cupKicker } from './cupDraw';
import { statTile, type CupEndContext } from './cupKnockout';

/** Confetti pieces: left %, top px, colour index, rotation degrees. Fixed, so every win looks the same. */
const CONFETTI: readonly [number, number, number, number][] = [
  [4, 30, 0, -20],
  [12, 90, 1, 35],
  [20, 20, 2, 10],
  [27, 120, 3, -40],
  [35, 50, 4, 25],
  [43, 10, 5, -10],
  [57, 16, 0, 40],
  [64, 80, 1, -30],
  [71, 28, 2, 15],
  [78, 110, 3, -25],
  [85, 40, 4, 30],
  [93, 90, 5, -15],
  [8, 160, 2, 20],
  [50, 130, 3, -35],
  [97, 20, 1, 5],
];
const CONFETTI_COLORS = ['#ff5a4e', '#3a7bff', '#2ec4b6', '#fffdf7', '#9b6bff', '#4f9a5a'];

function confetti(): HTMLElement {
  const layer = element('div', 'cup-confetti');
  layer.setAttribute('aria-hidden', 'true');
  CONFETTI.forEach(([left, top, color, turn], i) => {
    const piece = element('span', i % 3 === 0 ? 'dot' : '');
    piece.style.left = left + '%';
    piece.style.top = top + 'px';
    piece.style.background = CONFETTI_COLORS[color];
    piece.style.setProperty('--turn', turn + 'deg');
    piece.style.animationDelay = i * 90 + 'ms';
    layer.append(piece);
  });
  return layer;
}

function roadToCup(run: CupRun): HTMLElement {
  const box = element('div', 'cup-road');
  box.append(element('h3', '', 'Road to the cup'));
  const me = playerSeed(run);
  for (const match of run.matches.filter((m) => m.a === me || m.b === me)) {
    const result = match.result;
    if (!result) continue;
    const mine = match.a === me ? result.a : result.b;
    const theirs = match.a === me ? result.b : result.a;
    const row = element('div', 'cup-road-row' + (match.round === 2 ? ' final' : ''));
    const text = element('div', 'cup-road-text');
    text.append(
      element('b', '', driver(run, opponentOf(match, me)).name),
      element(
        'span',
        '',
        `${trackName(run.tracks[match.round])} · lap ${formatLapTime(mine.bestLap)}`,
      ),
      element('span', 'won-by', `Won by ${(theirs.raceTime - mine.raceTime).toFixed(2)} s`),
    );
    row.append(trackThumb(run.tracks[match.round], ROUND_TAGS[match.round], 'small'), text);
    box.append(row);
  }
  return box;
}

function podiumStep(who: CupDriver | null, place: number): HTMLElement {
  const step = element('div', `cup-step p${place}`);
  if (who)
    step.append(carChip(who), element('span', 'cup-step-name', who.isPlayer ? 'You' : who.name));
  step.append(element('div', 'cup-step-block', String(place)));
  return step;
}

function podium(run: CupRun): HTMLElement {
  const all = placings(run);
  const at = (place: number) => {
    const placing = all.find((p) => p.place === place);
    return placing ? driver(run, placing.seed) : null;
  };
  const box = element('div', 'cup-podium');
  const steps = element('div', 'cup-steps');
  steps.append(podiumStep(at(2), 2), podiumStep(at(1), 1), podiumStep(at(3), 3));
  box.append(drawing('cup-sunburst', ''), drawing('cup-big-trophy', bigTrophy(run.cupId)), steps);
  return box;
}

function unlockedCard(ctx: CupEndContext): HTMLElement {
  const { reward } = ctx;
  const card = element('div', 'cup-unlocked');
  card.append(element('span', 'cup-unlocked-label', 'Unlocked'));
  const lines = [
    ...reward.openedLevels.map((level) => ({
      tag: level.classId,
      title: `${findCup(level.cupId).name} · Class ${level.classId}`,
      sub: `Bring a class ${level.classId} car`,
    })),
    ...reward.openedTracks.map((trackId) => ({
      tag: '',
      title: trackName(trackId),
      sub: 'Now open in Quick race and Time trial',
    })),
  ];
  if (lines.length === 0) {
    card.append(
      element('p', 'cup-unlocked-none', 'Nothing new this time: the gold trophy is already yours.'),
    );
  }
  for (const line of lines) {
    const row = element('div', 'cup-unlocked-row');
    const tag = element(
      'span',
      `cup-class ${line.tag ? 'class-' + line.tag.toLowerCase() : 'track'}`,
      line.tag || '+',
    );
    const text = element('span', '');
    text.append(element('b', '', line.title), element('small', '', line.sub));
    row.append(tag, text);
    card.append(row);
  }
  return card;
}

function trophyShelf(run: CupRun, progress: Progress, newWin: boolean): HTMLElement {
  const shelf = element('div', 'cup-shelf');
  shelf.append(element('span', 'cup-unlocked-label', `${findCup(run.cupId).name} trophies`));
  const row = element('div', 'cup-shelf-row');
  for (const { id } of CAR_CLASSES) {
    const won = progress.cupBest(run.cupId, id) === 1;
    const slot = element('div', 'cup-shelf-slot' + (won ? ' won' : ''));
    const isNew = newWin && id === run.classId;
    slot.append(
      drawing('cup-shelf-cup', won ? trophy() : trophy('#eceae3', '#8a8f9c')),
      element('b', '', `Class ${id}`),
      element(
        'small',
        isNew ? 'new' : '',
        isNew ? 'New!' : won ? 'Gold' : progress.isCupOpen(run.cupId, id) ? 'Open' : 'Locked',
      ),
    );
    row.append(slot);
  }
  shelf.append(row);
  return shelf;
}

export function buildCupChampion(ctx: CupEndContext & { progress: Progress }): HTMLElement[] {
  const { run, reward } = ctx;
  const me = playerSeed(run);
  const mine = run.matches
    .filter((m) => m.result && (m.a === me || m.b === me))
    .map((m) => (m.a === me ? m.result?.a : m.result?.b));
  const totalTime = mine.reduce((sum, s) => sum + (s?.raceTime ?? 0), 0);
  const offs = mine.reduce((sum, s) => sum + (s?.deslots ?? 0), 0);

  const head = element('div', 'cup-head center');
  head.append(cupKicker(run), element('h2', 'cup-shout champion', 'Champion!'));

  const left = element('div', 'cup-champ-left');
  const tiles = element('div', 'cup-stats');
  tiles.append(
    statTile('Points', `+${reward.points}`),
    statTile('Coins', `+${reward.coins.toLocaleString('en-US')}`),
    statTile('Race time', formatLapTime(totalTime)),
    statTile('Offs', String(offs)),
  );
  left.append(roadToCup(run), tiles);

  const right = element('div', 'cup-champ-right');
  const buttons = element('div', 'cup-buttons column');
  buttons.append(
    button('Continue', 'big-btn primary cup-go', ctx.cups),
    button('Race this cup again', 'big-btn', ctx.retry),
  );
  right.append(unlockedCard(ctx), trophyShelf(run, ctx.progress, reward.newBest), buttons);

  const body = element('div', 'cup-champ');
  body.append(left, podium(run), right);
  const screen = element('div', 'cup-champ-screen');
  screen.append(confetti(), head, body);
  return [screenHeader('Cup won', ctx.coins, ctx.cups), screen];
}
