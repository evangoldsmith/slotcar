// After a cup race, two views of one screen. First your race: your place,
// times and the finishing order with the points it paid. A few seconds later
// it turns to the cup's points table, where the new points count up and the
// drivers slide into their new order, beside the next track. The switch at
// the top goes back and forth by hand, which stops the automatic turn.

import { findCup } from '../../sim/cup/cups';
import { placeIn, PLAYER, standingOf, standings, type CupRun } from '../../sim/cup/cupRun';
import type { UiSoundName } from '../../audio/uiSounds';
import { formatGap, formatLapTime, formatPlace } from '../format';
import { button, element } from '../menuKit';
import {
  box,
  carPicture,
  cupChip,
  cupEmblem,
  icon,
  placeDisc,
  trackName,
  trackPicture,
} from './cupArt';
import { backButton, cupScreen, mainButton } from './cupScreen';
import { nextRaceLine } from './cupWords';

/** What the race just run was like. */
export interface RaceReport {
  /** Race times in seconds by driver, null for one that never finished. */
  times: readonly (number | null)[];
  /** The player's best lap, seconds. */
  bestLap: number | null;
  /** True if that lap beat the player's earlier best race lap here. */
  newBest: boolean;
  /** Times the player flew off. */
  offs: number;
}

export interface CupPostRaceContext {
  /** The cup with this race already in its results. */
  run: CupRun;
  report: RaceReport;
  /** Each driver's car picture. */
  portraits: readonly string[];
  sound(name: UiSoundName): void;
  leave(): void;
  /** On to the next race, or after the last one to the podium. */
  next(): void;
}

/** How long your race shows before the points table, ms. The bar that fills up takes as long. */
const RACE_VIEW_MS = 5000;
/** The table waits this long before the new points count up, ms. */
const COUNT_DELAY_MS = 900;
const COUNT_MS = 1000;
/** Pause between the last point and the drivers sliding into order, ms. */
const SLIDE_DELAY_MS = 350;
/** Ticks heard while the points count up. */
const COUNT_TICKS = 8;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function tile(label: string, value: string, note = ''): HTMLElement {
  return box(
    'cup-tile',
    element('small', '', label),
    element('b', '', value),
    element('i', '', note),
  );
}

/** Your race: a big place over your car, three numbers, and the finishing order. */
function raceView(context: CupPostRaceContext, showTable: () => void): HTMLElement {
  const { run, report, portraits } = context;
  const order = run.results[run.results.length - 1];
  const place = placeIn(order, PLAYER);
  const winnerTime = report.times[order[0]];
  const rows = order.map((driver, i) => {
    const time = report.times[driver];
    const shown =
      time === null || winnerTime === null
        ? formatLapTime(null)
        : i === 0
          ? formatLapTime(time)
          : formatGap(time - winnerTime);
    return box(
      'cup-row cup-result' + (driver === PLAYER ? ' you' : ''),
      placeDisc(i + 1),
      carPicture(portraits[driver], 'cup-car-picture'),
      element('b', 'cup-row-name', run.drivers[driver].name),
      element('span', 'cup-row-time', shown),
      element('b', 'cup-row-points', `+${run.points[i]}`),
    );
  });
  const track = run.tracks[run.results.length - 1];
  const fill = element('i');
  fill.style.animationDuration = `${RACE_VIEW_MS}ms`;
  return box(
    'cup-view cup-race-view',
    box(
      'cup-race-main',
      box(
        'cup-race-you',
        box(
          'cup-race-hero',
          element('h2', 'cup-shout', formatPlace(place)),
          carPicture(portraits[PLAYER], 'cup-car-picture'),
          element('b', 'cup-race-gain', `+${run.points[place - 1]} pts`),
        ),
        box(
          'cup-tiles',
          tile('Race time', formatLapTime(report.times[PLAYER])),
          tile('Best lap', formatLapTime(report.bestLap), report.newBest ? 'New best' : ''),
          tile('Times off', String(report.offs)),
        ),
      ),
      box(
        'cup-panel cup-order',
        box(
          'cup-order-head',
          element('h3', '', trackName(track)),
          element('span', '', `Race ${run.results.length} of ${run.tracks.length}`),
        ),
        ...rows,
      ),
    ),
    box(
      'cup-foot',
      box('cup-note cup-countdown', 'Cup standings next', box('cup-bar', fill)),
      mainButton('See standings', showTable),
    ),
  );
}

interface TableRow {
  root: HTMLElement;
  place: HTMLElement;
  total: HTMLElement;
}

/** The points table; `play` counts the race's points in and slides the rows into order. */
function pointsTable(context: CupPostRaceContext) {
  const { run, portraits } = context;
  const races = run.results.length;
  const rows = run.drivers.map((driver, id): TableRow => {
    const before = standingOf(run, id, races - 1).place;
    const after = standingOf(run, id);
    const moved = races > 1 ? before - after.place : 0;
    const place = element('b', 'cup-row-rank');
    const total = element('b', 'cup-row-points');
    const arrow = box('cup-row-move' + (moved < 0 ? ' down' : ''));
    if (moved !== 0) arrow.append(icon(moved > 0 ? 'up' : 'down'));
    const root = box(
      'cup-row cup-standing' + (driver.isPlayer ? ' you' : ''),
      place,
      arrow,
      carPicture(portraits[id], 'cup-car-picture'),
      element('b', 'cup-row-name', driver.name),
      ...run.tracks.map((_, i) => element('span', 'cup-row-race', String(after.perRace[i] ?? '–'))),
      total,
    );
    return { root, place, total };
  });

  /** Shows the table with this share (0 to 1) of the race's points added, in the old or new order. */
  function draw(share: number, settled: boolean): void {
    rows.forEach((row, id) => {
      const before = standingOf(run, id, races - 1);
      const after = standingOf(run, id);
      const place = settled ? after.place : before.place;
      row.place.textContent = String(place);
      row.root.style.setProperty('--row', String(place - 1));
      row.root.classList.toggle('settled', settled);
      row.total.textContent = String(
        Math.round(before.total + (after.total - before.total) * share),
      );
    });
  }

  // First to last, for screen readers; the rows are placed by --row.
  const list = box('cup-table', ...standings(run).map(({ driver }) => rows[driver].root));
  return { list, draw };
}

/** The card beside the table: the next track and what you need there, or the end of the cup. */
function nextCard(context: CupPostRaceContext): { card: HTMLElement; line: HTMLElement } {
  const { run } = context;
  const races = run.results.length;
  const next: string | undefined = run.tracks[races];
  if (next === undefined) {
    const line = element('p', '', 'All three races are run. Time for the podium.');
    return {
      card: box(
        'cup-panel cup-next done',
        box('cup-next-picture', cupEmblem(run.cupId)),
        box('cup-next-text', element('h3', '', 'That’s the cup'), line),
      ),
      line,
    };
  }
  const line = element('p', '', nextRaceLine(run));
  const label = races === run.tracks.length - 1 ? 'Last race' : `Race ${races + 1}`;
  return {
    card: box(
      'cup-panel cup-next',
      box('cup-next-picture', trackPicture(next), element('span', '', label)),
      box('cup-next-text', element('h3', '', trackName(next)), line),
    ),
    line,
  };
}

/** Which races are done, as ticks, and how many are left. */
function raceCount(run: CupRun): HTMLElement {
  const done = run.results.length;
  const left = run.tracks.length - done;
  const pips = run.tracks.map((_, i) => {
    const pip = element('span', i < done ? 'done' : '', i < done ? '' : String(i + 1));
    if (i < done) pip.append(icon('check'));
    return pip;
  });
  return box(
    'cup-chip cup-pips',
    ...pips,
    left === 0 ? 'All races done' : left === 1 ? '1 race left' : `${left} races left`,
  );
}

export function buildCupPostRace(context: CupPostRaceContext): HTMLElement {
  const { run, sound } = context;
  const cup = findCup(run.cupId);
  let timers: number[] = [];
  let frame = 0;

  const later = (ms: number, act: () => void) =>
    timers.push(
      window.setTimeout(() => {
        // The player may have left the screen by now.
        if (screen.isConnected) act();
      }, ms),
    );
  function stop(): void {
    timers.forEach((t) => clearTimeout(t));
    timers = [];
    cancelAnimationFrame(frame);
  }

  const table = pointsTable(context);
  const { card, line } = nextCard(context);
  const last = run.results.length === run.tracks.length;
  const race = raceView(context, showTable);
  const headings = [
    element('span', 'cup-row-name', 'Driver'),
    ...run.tracks.map((_, i) => element('span', 'cup-row-race', `Race ${i + 1}`)),
    element('span', 'cup-row-points', 'Points'),
  ];
  const standingsView = box(
    'cup-view cup-table-view',
    box(
      'cup-panel cup-table-panel',
      box(
        'cup-table-head',
        cupEmblem(cup.id),
        box(
          '',
          element('h3', '', cup.name),
          element('small', '', `After race ${run.results.length} of ${run.tracks.length}`),
        ),
      ),
      box('cup-table-labels', ...headings),
      table.list,
    ),
    box('cup-next-side', card, mainButton(last ? 'To the podium' : 'Next race', context.next)),
  );

  const raceTab = button('This race', '', showRace);
  const tableTab = button('Cup standings', '', showTable);
  const tabs = box('cup-switch', raceTab, tableTab);
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Result');

  function turnTo(showing: 'race' | 'table'): void {
    race.hidden = showing !== 'race';
    standingsView.hidden = showing !== 'table';
    raceTab.setAttribute('aria-pressed', String(showing === 'race'));
    tableTab.setAttribute('aria-pressed', String(showing === 'table'));
  }

  /** Back to the race by hand: it stays until the player moves on. */
  function showRace(): void {
    stop();
    race.classList.add('held');
    turnTo('race');
  }

  function settle(): void {
    table.draw(1, true);
    line.classList.remove('waiting');
  }

  function showTable(): void {
    stop();
    turnTo('table');
    if (reducedMotion()) {
      settle();
      return;
    }
    table.draw(0, false);
    line.classList.add('waiting');
    later(COUNT_DELAY_MS, () => {
      const start = performance.now();
      let ticks = 0;
      const step = (now: number) => {
        if (!screen.isConnected) return;
        const share = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
        table.draw(share, false);
        if (share * COUNT_TICKS > ticks && share < 1) {
          ticks++;
          sound('tick');
        }
        if (share < 1) frame = requestAnimationFrame(step);
        else {
          later(SLIDE_DELAY_MS, () => {
            sound('banner');
            settle();
          });
        }
      };
      frame = requestAnimationFrame(step);
    });
  }

  const screen = cupScreen(
    'cup-post',
    run.cupId,
    box(
      'cup-post-top',
      box('cup-post-left', backButton('Leave the cup', context.leave), cupChip(cup, run.classId)),
      tabs,
      box('cup-post-right', raceCount(run)),
    ),
    race,
    standingsView,
  );
  turnTo('race');
  later(RACE_VIEW_MS, showTable);
  return screen;
}
