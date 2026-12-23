// The setup screen for a quick race or a time trial: the track list on the
// left, a big picture of the chosen track with what the player has done on
// it, the cars (and paint) below, and on the right a "ticket" with the race
// options, the coins on offer and the start button. Locked tracks and cars
// can be looked at; the start button says what is missing.

import type { Difficulty } from '../sim/ai';
import type { CarDefinition } from '../sim/carStats';
import type { TrackDefinition } from '../sim/track';
import { MEDALS, PROGRESSION, raceCoins } from '../progress/progression';
import type { Progress } from '../progress/progress';
import { FOUR_LANES } from '../sim/groupRace';
import { carIcon } from './carArt';
import { classBadge, classLockText, fittedRating } from './classBadge';
import { classMedalTimes } from '../sim/carClass';
import { formatLapTime } from './format';
import { LOCK_ICON } from './menuArt';
import { scroller } from './scrollers';
import {
  button,
  drawing,
  element,
  group,
  medalDot,
  screenHeader,
  segmented,
  type Choice,
} from './menuKit';
import { PALETTE, type PaintStore } from './paints';
import { trackBlurb, trackOutline, trackPreview } from './trackArt';
import { formatCoins, MEDAL_NAMES, trackUnlockText } from './unlocks';
import type { Pick } from './menus';

/** Race lengths offered in a quick race. */
const LAP_CHOICES = [3, 5, 10];

/** A four-car race is the player against three AI rivals, or four people. */
export type FourCarDrivers = 'rivals' | 'people';

export interface SetupState {
  twoPlayer: boolean;
  difficulty: Difficulty;
  laps: number;
  /** Player 1's lane, from 0. */
  lane: number;
  /** Who drives in a four-car race; null for the usual two cars. */
  fourCar: FourCarDrivers | null;
  track: TrackDefinition;
  /** Player 1, then player 2. */
  picks: [Pick, Pick];
  /** Whose car the car panel is choosing. */
  choosing: 0 | 1;
}

export interface SetupContext {
  mode: 'quickRace' | 'timeTrial';
  state: SetupState;
  cars: readonly CarDefinition[];
  tracks: readonly TrackDefinition[];
  progress: Progress;
  paints: PaintStore;
  redraw(): void;
  back(): void;
  start(): void;
  pickCar(index: 0 | 1, car: CarDefinition): void;
  pickColor(index: 0 | 1, color: string): void;
}

/** Back to two cars, which have two lanes. */
function leaveFourCar(state: SetupState): void {
  state.fourCar = null;
  state.lane = Math.min(state.lane, 1);
}

function lockedLine(content: string): HTMLElement {
  const line = element('span', 'locked-line');
  line.innerHTML = LOCK_ICON;
  line.append(content);
  return line;
}

function trackNote(ctx: SetupContext, track: TrackDefinition): HTMLElement {
  const { progress } = ctx;
  const note = element('span', 'track-note');
  if (!progress.isTrackOpen(track.id)) {
    const how = trackUnlockText(track, ctx.tracks).replace(/^Win a race at /, 'win at ');
    // Small screens leave out how to open it, which the picture says too.
    note.append('Locked', element('span', 'track-how', ' · ' + how));
    return note;
  }
  const medal = progress.medal(track.id);
  if (medal) note.append(MEDAL_NAMES[medal] + ' medal');
  else note.append(ctx.mode === 'timeTrial' ? 'No medal yet' : 'Open');
  return note;
}

function trackList(ctx: SetupContext): HTMLElement {
  const panel = element('div', 'track-panel');
  const list = scroller('track-items');
  list.setAttribute('role', 'radiogroup');
  list.setAttribute('aria-label', 'Track');
  for (const track of ctx.tracks) {
    const item = element('button', 'track-item');
    item.type = 'button';
    item.setAttribute('role', 'radio');
    item.setAttribute('aria-checked', String(track.id === ctx.state.track.id));
    if (!ctx.progress.isTrackOpen(track.id)) item.classList.add('locked');
    item.onclick = () => {
      ctx.state.track = track;
      ctx.state.laps = track.laps;
      ctx.redraw();
    };
    const text = element('span', 'track-text');
    text.append(element('span', 'track-name', track.name), trackNote(ctx, track));
    item.append(drawing('track-outline', trackOutline(track)), text);
    list.append(item);
  }
  panel.append(
    element('h3', 'menu-label', 'Tracks'),
    list,
    element(
      'p',
      'menu-note',
      'Tap a locked track to look at it. Win on Normal or Hard to open the next one.',
    ),
  );
  return panel;
}

function preview(ctx: SetupContext): HTMLElement {
  const { track } = ctx.state;
  const { progress } = ctx;
  const box = element('div', 'track-preview');
  const image = trackPreview(track);
  if (image) {
    const img = element('img');
    img.src = image;
    img.alt = '';
    box.append(img);
  } else {
    box.append(drawing('preview-outline', trackOutline(track)));
  }
  const top = element('div', 'preview-top');
  const nameCard = element('div', 'preview-name');
  nameCard.append(element('h3', '', track.name), element('p', '', trackBlurb(track)));
  top.append(nameCard);
  const open = progress.isTrackOpen(track.id);
  if (!open) {
    box.classList.add('locked');
    top.append(lockedLine('Locked'));
  }
  const chips = element('div', 'preview-chips');
  if (!open) {
    chips.append(element('span', 'chip', trackUnlockText(track, ctx.tracks) + ' to open it'));
  } else {
    const best = progress.trialBest(track.id);
    if (best !== null) chips.append(element('span', 'chip', 'Best lap ' + formatLapTime(best)));
    const medal = progress.medal(track.id);
    const medalChip = element('span', 'chip');
    if (medal) medalChip.append(medalDot(medal), MEDAL_NAMES[medal] + ' medal');
    else medalChip.append('No medal yet');
    chips.append(medalChip);
  }
  box.append(top, chips);
  return box;
}

function carPanel(ctx: SetupContext): HTMLElement {
  const { state, progress } = ctx;
  const panel = element('div', 'car-panel');
  const twoPlayer = state.twoPlayer && ctx.mode === 'quickRace';
  const index = twoPlayer ? state.choosing : 0;
  if (twoPlayer) {
    panel.append(
      segmented(
        'Choosing car for',
        [
          { value: 0 as const, text: 'Player 1' },
          { value: 1 as const, text: 'Player 2' },
        ],
        index,
        (value) => {
          state.choosing = value;
          ctx.redraw();
        },
      ),
    );
  }
  const pick = state.picks[index];
  const cards = scroller('car-cards');
  cards.setAttribute('role', 'radiogroup');
  cards.setAttribute('aria-label', `Player ${index + 1} car`);
  for (const car of ctx.cars) {
    const chosen = car.id === pick.car.id;
    const card = element('button', 'car-card');
    card.type = 'button';
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', String(chosen));
    card.onclick = () => ctx.pickCar(index, car);
    const owned = progress.ownsCar(car);
    card.classList.toggle('locked', !owned);
    const name = element('span', 'car-name', car.shortName);
    name.append(' ', classBadge(fittedRating(car, progress)));
    card.append(
      carIcon(car),
      name,
      owned
        ? element('span', 'car-note', 'Owned')
        : lockedLine(classLockText(car, progress) ?? formatCoins(progress.price(car) ?? 0)),
    );
    cards.append(card);
  }
  const swatches = element('div', 'swatches');
  swatches.setAttribute('role', 'radiogroup');
  swatches.setAttribute('aria-label', `Player ${index + 1} color`);
  for (const { name, color } of PALETTE) {
    const swatch = button('', 'swatch', () => ctx.pickColor(index, color));
    swatch.style.background = color;
    swatch.title = name;
    swatch.setAttribute('role', 'radio');
    swatch.setAttribute('aria-label', name);
    swatch.setAttribute('aria-checked', String(pick.paint.body === color));
    swatches.append(swatch);
  }
  panel.append(cards, swatches);
  return panel;
}

/** Why the race can't start yet, or null if it can. */
function blocker(ctx: SetupContext): string | null {
  const { state, progress } = ctx;
  if (!progress.isTrackOpen(state.track.id)) return 'Track locked';
  const racers = state.twoPlayer && ctx.mode === 'quickRace' ? state.picks : [state.picks[0]];
  if (racers.some((pick) => !progress.ownsCar(pick.car))) return 'Buy this car first';
  return null;
}

function startButton(ctx: SetupContext, label: string): HTMLButtonElement {
  const reason = blocker(ctx);
  const start = button(reason ?? label, 'big-btn primary start-btn', ctx.start);
  start.disabled = reason !== null;
  return start;
}

function coinRows(rows: [string, number][]): HTMLElement {
  const box = element('div', 'ticket-coins');
  for (const [label, coins] of rows) {
    const row = element('div', 'ticket-row');
    row.append(
      element('span', '', label),
      element('strong', '', '+' + coins.toLocaleString('en-US')),
    );
    box.append(row);
  }
  return box;
}

/** What can be set for a quick race, and the coins on offer. */
function quickRaceOptions(ctx: SetupContext): HTMLElement[] {
  const { state } = ctx;
  const { fourCar } = state;
  const players = segmented<1 | 2 | 4>(
    'Players',
    [
      { value: 1, text: '1 player' },
      { value: 2, text: '2 players' },
      { value: 4, text: '4 cars' },
    ],
    fourCar ? 4 : state.twoPlayer ? 2 : 1,
    (value) => {
      state.twoPlayer = value === 2;
      if (value === 4) state.fourCar = 'rivals';
      else leaveFourCar(state);
      state.choosing = 0;
      ctx.redraw();
    },
  );
  const drivers = segmented<FourCarDrivers>(
    'Drivers',
    [
      { value: 'rivals', text: 'You + 3 rivals' },
      { value: 'people', text: '4 people' },
    ],
    fourCar ?? 'rivals',
    (value) => {
      state.fourCar = value;
      ctx.redraw();
    },
  );
  /** People drive every car, so there is no rival to set and nothing to pay. */
  const allPeople = state.twoPlayer || fourCar === 'people';
  const laps = segmented(
    'Laps',
    LAP_CHOICES.map((n) => ({ value: n, text: String(n) })),
    state.laps,
    (value) => {
      state.laps = value;
      ctx.redraw();
    },
  );
  const laneLabel = state.twoPlayer ? 'Player 1 lane' : 'Lane';
  const lane = segmented(
    laneLabel,
    fourCar
      ? FOUR_LANES.map((_, i) => ({ value: i, text: String(i + 1) }))
      : [
          { value: 0, text: 'Lane 1' },
          { value: 1, text: 'Lane 2' },
        ],
    state.lane,
    (value) => {
      state.lane = value;
      ctx.redraw();
    },
  );
  const levels: Choice<Difficulty>[] = [
    { value: 'easy', text: 'Easy' },
    { value: 'normal', text: 'Normal' },
    { value: 'hard', text: 'Hard' },
  ];
  const rival = segmented('Rival', levels, state.difficulty, (value) => {
    state.difficulty = value;
    ctx.redraw();
  });
  const playerClass = fittedRating(state.picks[0].car, ctx.progress).carClass.id;
  const parts = [
    group('Players', players),
    ...(fourCar ? [group('Drivers', drivers)] : []),
    group('Laps', laps),
    ...(fourCar === 'people' ? [] : [group(laneLabel, lane)]),
    ...(allPeople
      ? []
      : [
          group('Rival', rival),
          element(
            'p',
            'ticket-note ticket-extra',
            fourCar
              ? `Your rivals drive class ${playerClass} cars.`
              : `Your rival drives a class ${playerClass} car.`,
          ),
        ]),
    element('div', 'ticket-tear'),
  ];
  if (fourCar) {
    parts.push(element('p', 'ticket-note', 'Four-car races pay no coins.'));
  } else if (state.twoPlayer) {
    parts.push(element('p', 'ticket-note', 'Two-player races pay no coins.'));
  } else {
    const difficulty = state.difficulty;
    const loss = raceCoins({ won: false, cleanLaps: 0, difficulty });
    const label = element('p', 'ticket-note ticket-extra');
    label.append(
      element('span', 'coin'),
      `Coins · ${levels.find((l) => l.value === difficulty)?.text} rival`,
    );
    parts.push(
      label,
      coinRows([
        ['Win', raceCoins({ won: true, cleanLaps: 0, difficulty })],
        ['Lose', loss],
        ['Each clean lap', raceCoins({ won: false, cleanLaps: 1, difficulty }) - loss],
      ]),
    );
  }
  return parts;
}

/** The track's medal times, ticked where earned, and the best lap so far. */
function medalTargets(ctx: SetupContext): HTMLElement {
  const { track } = ctx.state;
  const box = element('div', 'medal-targets');
  const base = track.kind === 'path' ? track.data.timeTrial : null;
  if (!base) return box;
  // The times scale to the class of the chosen car, with its parts.
  const carClass = fittedRating(ctx.state.picks[0].car, ctx.progress).carClass;
  const times = classMedalTimes(base, track.id, carClass);
  const held = ctx.progress.medal(track.id);
  for (const medal of [...MEDALS].reverse()) {
    const earned = held !== null && MEDALS.indexOf(held) >= MEDALS.indexOf(medal);
    const row = element('div', 'medal-row' + (earned ? ' earned' : ''));
    row.append(
      medalDot(medal),
      element('span', 'medal-name', MEDAL_NAMES[medal]),
      element('span', 'medal-time', formatLapTime(times[medal])),
      element('span', 'medal-done', earned ? '✓' : ''),
    );
    box.append(row);
  }
  return box;
}

/** The medal times to beat, and what they pay. */
function timeTrialOptions(ctx: SetupContext): HTMLElement[] {
  const best = ctx.progress.trialBest(ctx.state.track.id);
  const pay = PROGRESSION.timeTrialMedals;
  return [
    element(
      'p',
      'ticket-note ticket-extra',
      'Solo laps on one slot down the middle, against your best-lap ghost.',
    ),
    group(
      `Medal times · class ${fittedRating(ctx.state.picks[0].car, ctx.progress).carClass.id}`,
      medalTargets(ctx),
    ),
    element('p', 'ticket-best', 'Your best lap ' + formatLapTime(best)),
    element('div', 'ticket-tear'),
    element('p', 'ticket-note ticket-extra', 'Each new medal pays coins once.'),
    coinRows([
      ['Bronze', pay.bronze],
      ['Silver', pay.silver],
      ['Gold', pay.gold],
    ]),
  ];
}

export function buildRaceSetup(ctx: SetupContext): HTMLElement[] {
  const racing = ctx.mode === 'quickRace';
  const options = scroller('ticket-options');
  options.append(...(racing ? quickRaceOptions(ctx) : timeTrialOptions(ctx)));
  const ticket = element('div', 'ticket');
  ticket.append(
    element('div', 'ticket-band'),
    element('h3', 'ticket-title', racing ? 'Race ticket' : 'Time trial'),
    options,
    startButton(ctx, racing ? 'Start race' : 'Start time trial'),
  );
  const middle = element('div', 'setup-middle');
  middle.append(preview(ctx), carPanel(ctx));
  const grid = element('div', 'setup-grid');
  grid.append(trackList(ctx), middle, ticket);
  return [screenHeader(racing ? 'Quick race' : 'Time trial', ctx.progress.coins, ctx.back), grid];
}
