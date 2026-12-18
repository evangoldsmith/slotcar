// The menu screens over the title backdrop: the title (Quick race, Time
// trial, Garage, Settings, and the coin balance), the quick-race setup (one
// or two players, track, laps, lane, rival, and a car and color for each
// player), the time-trial setup (track with its medal targets, car and
// color) and Settings (sound, starting camera, graphics, reset). Locked
// tracks and cars show what opens them.

import type { Difficulty } from '../sim/ai';
import { CAMERA_NAMES, type CameraName } from '../render/camera';
import type { CarDefinition, CarPaint } from '../sim/carStats';
import type { TrackDefinition } from '../sim/track';
import { MEDALS } from '../progress/progression';
import type { Progress } from '../progress/progress';
import { byId } from './dom';
import { formatLapTime } from './format';
import { PALETTE, type PaintStore } from './paints';
import type { GraphicsMode, Settings } from './settings';
import { formatCoins, MEDAL_ICONS, MEDAL_NAMES, trackUnlockText } from './unlocks';

/** Player 2's color when both players pick the same car and color. */
const CONTRAST_COLORS = ['#3a7bff', '#ff4d4d'];
/** Race lengths offered in a quick race. */
const LAP_CHOICES = [3, 5, 10];

export interface Pick {
  car: CarDefinition;
  paint: CarPaint;
}

export interface QuickRaceChoice {
  twoPlayer: boolean;
  track: TrackDefinition;
  /** Player 1, then player 2 in a two-player race. */
  players: Pick[];
  /** How hard the AI rival drives (one-player races). */
  difficulty: Difficulty;
  laps: number;
  /** Player 1's lane, 0 or 1. */
  lane: number;
}

export interface TimeTrialChoice {
  track: TrackDefinition;
  player: Pick;
}

export interface MenuActions {
  quickRace(choice: QuickRaceChoice): void;
  timeTrial(choice: TimeTrialChoice): void;
  openGarage(): void;
  openSettings(): void;
  setMuted(muted: boolean): void;
  setCamera(camera: CameraName): void;
  setGraphics(mode: GraphicsMode): void;
  resetSavedData(): void;
}

export interface Menus {
  showTitle(): void;
  showQuickRace(): void;
  showTimeTrial(): void;
  showSettings(settings: Settings): void;
  hide(): void;
  readonly isOpen: boolean;
  /** Esc: from a sub-screen back to the title. Returns false on the title itself. */
  back(): boolean;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const el = element('button', className, text);
  el.type = 'button';
  el.onclick = onClick;
  return el;
}

/** A row of toggle buttons where exactly one is chosen. */
function choiceRow<T>(
  label: string,
  options: readonly { value: T; text: string; disabled?: boolean; note?: string }[],
  chosen: T,
  choose: (value: T) => void,
  className = 'choice-row',
): HTMLElement {
  const row = element('div', className);
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', label);
  for (const option of options) {
    const el = button(option.text, 'car-tab', () => choose(option.value));
    el.setAttribute('role', 'radio');
    el.setAttribute('aria-checked', String(option.value === chosen));
    el.setAttribute('aria-selected', String(option.value === chosen));
    if (option.disabled) {
      el.disabled = true;
      el.classList.add('locked');
    }
    if (option.note) el.append(element('small', 'note', option.note));
    row.append(el);
  }
  return row;
}

export function createMenus(
  cars: readonly CarDefinition[],
  raceTracks: readonly TrackDefinition[],
  paints: PaintStore,
  progress: Progress,
  actions: MenuActions,
): Menus {
  const root = byId('menu');
  const panel = byId('menuPanel');
  let screen: 'title' | 'quickRace' | 'timeTrial' | 'settings' | null = null;
  let twoPlayer = false;
  let difficulty: Difficulty = 'normal';
  let laps = raceTracks[0].laps;
  let lane = 0;
  let track = raceTracks[0];
  const starter = cars.find((car) => progress.ownsCar(car)) ?? cars[0];
  const picks: [Pick, Pick] = [
    { car: starter, paint: paints.get(starter) },
    { car: starter, paint: { ...starter.defaultPaint } },
  ];

  // Clicks on menu buttons must not count as throttle presses or keep focus.
  root.addEventListener('click', (e) => {
    const target = (e.target as Element).closest('button');
    if (target && e.detail) target.blur();
  });

  /** Gives player 2 a different color if both would look the same. */
  function keepPlayersApart(): void {
    const [one, two] = picks;
    if (one.car.id === two.car.id && one.paint.body === two.paint.body) {
      const body = CONTRAST_COLORS.find((c) => c !== one.paint.body) ?? CONTRAST_COLORS[0];
      picks[1] = { ...two, paint: { ...two.paint, body } };
    }
  }

  /** Player 1's paint may have changed in the garage, and a car bought or a save reset. */
  function refreshPicks(): void {
    for (const index of [0, 1] as const) {
      if (!progress.ownsCar(picks[index].car)) {
        picks[index] = { car: starter, paint: { ...starter.defaultPaint } };
      }
    }
    picks[0] = { car: picks[0].car, paint: paints.get(picks[0].car) };
  }

  function show(next: typeof screen, build: () => HTMLElement[]): void {
    screen = next;
    root.hidden = false;
    document.body.classList.add('in-menu');
    panel.replaceChildren(...build());
    panel.scrollTop = 0;
  }

  function coinBadge(): HTMLElement {
    const badge = element('p', 'coin-badge', '🪙 ' + formatCoins(progress.coins));
    badge.setAttribute('aria-label', formatCoins(progress.coins));
    return badge;
  }

  function title(): HTMLElement[] {
    const heading = element('h1');
    heading.append('Flat Out', element('small', '', 'Slot Racing'));
    const list = element('div', 'menu-buttons');
    list.append(
      button('Quick race', 'big-btn primary', () => menus.showQuickRace()),
      button('Time trial', 'big-btn', () => menus.showTimeTrial()),
      button('Garage', 'big-btn', () => actions.openGarage()),
      button('Settings', 'big-btn', () => actions.openSettings()),
    );
    return [heading, coinBadge(), list];
  }

  /** Keeps the picked track to an open one. */
  function openTrack(): TrackDefinition {
    if (!progress.isTrackOpen(track.id)) track = raceTracks[0];
    return track;
  }

  /** The track list, locked tracks greyed out with what opens them. */
  function trackPicker(
    redraw: () => void,
    note: (t: TrackDefinition) => string = () => '',
  ): HTMLElement {
    return choiceRow(
      'Track',
      raceTracks.map((t) => {
        const open = progress.isTrackOpen(t.id);
        return {
          value: t.id,
          text: t.name,
          disabled: !open,
          note: open ? note(t) : '🔒 ' + trackUnlockText(t, raceTracks),
        };
      }),
      openTrack().id,
      (id) => {
        track = raceTracks.find((t) => t.id === id) ?? track;
        laps = track.laps;
        redraw();
      },
      'track-list',
    );
  }

  function playerPicker(index: 0 | 1, redraw: () => void): HTMLElement {
    const pick = picks[index];
    const box = element('div', 'menu-player');
    box.append(element('h3', '', twoPlayer ? `Player ${index + 1}` : 'Your car'));
    box.append(
      choiceRow(
        `Player ${index + 1} car`,
        cars.map((car) => ({
          value: car,
          text: car.name.replace(/^(Honda|BMW|Porsche) /, ''),
          disabled: !progress.ownsCar(car),
          note: progress.ownsCar(car) ? '' : '🔒 ' + formatCoins(progress.price(car) ?? 0),
        })),
        pick.car,
        (car) => {
          picks[index] = { car, paint: index === 0 ? paints.get(car) : { ...car.defaultPaint } };
          keepPlayersApart();
          redraw();
        },
        'car-tabs',
      ),
    );
    const swatches = element('div', 'swatches');
    swatches.setAttribute('role', 'radiogroup');
    swatches.setAttribute('aria-label', `Player ${index + 1} color`);
    for (const { name, color } of PALETTE) {
      const swatch = button('', 'swatch', () => {
        const paint = { ...pick.paint, body: color };
        picks[index] = { ...pick, paint };
        if (index === 0) paints.set(pick.car, paint);
        redraw();
      });
      swatch.style.background = color;
      swatch.title = name;
      swatch.setAttribute('role', 'radio');
      swatch.setAttribute('aria-label', name);
      swatch.setAttribute('aria-checked', String(pick.paint.body === color));
      swatches.append(swatch);
    }
    box.append(swatches);
    return box;
  }

  function quickRace(): HTMLElement[] {
    const heading = element('h2', '', 'Quick race');
    const players = choiceRow(
      'Players',
      [
        { value: false, text: '1 player' },
        { value: true, text: '2 players' },
      ],
      twoPlayer,
      (value) => {
        twoPlayer = value;
        keepPlayersApart();
        menus.showQuickRace();
      },
    );
    const redraw = () => menus.showQuickRace();
    const tracks = trackPicker(redraw);
    const lapCount = choiceRow(
      'Laps',
      LAP_CHOICES.map((n) => ({ value: n, text: `${n} laps` })),
      laps,
      (value) => {
        laps = value;
        redraw();
      },
    );
    const laneRow = choiceRow(
      twoPlayer ? 'Player 1 lane' : 'Lane',
      [
        { value: 0, text: 'Lane 1' },
        { value: 1, text: 'Lane 2' },
      ],
      lane,
      (value) => {
        lane = value;
        redraw();
      },
    );
    const rivalLevel = choiceRow(
      'Rival',
      [
        { value: 'easy' as const, text: 'Easy' },
        { value: 'normal' as const, text: 'Normal' },
        { value: 'hard' as const, text: 'Hard' },
      ],
      difficulty,
      (value) => {
        difficulty = value;
        menus.showQuickRace();
      },
    );
    const pickers = element('div', 'menu-players');
    pickers.append(playerPicker(0, redraw));
    if (twoPlayer) pickers.append(playerPicker(1, redraw));
    const go = element('div', 'menu-buttons row');
    go.append(
      button('Back', 'big-btn', () => menus.showTitle()),
      button('Start race', 'big-btn primary', () =>
        actions.quickRace({
          twoPlayer,
          track: openTrack(),
          players: twoPlayer ? [...picks] : [picks[0]],
          difficulty,
          laps,
          lane,
        }),
      ),
    );
    return [
      heading,
      ...(twoPlayer ? [] : [coinBadge()]),
      element('h3', '', 'Players'),
      players,
      element('h3', '', 'Track'),
      tracks,
      element('h3', '', 'Laps'),
      lapCount,
      element('h3', '', twoPlayer ? 'Player 1 lane' : 'Lane'),
      laneRow,
      ...(twoPlayer ? [] : [element('h3', '', 'Rival'), rivalLevel]),
      pickers,
      ...(twoPlayer ? [element('p', 'menu-note', 'Two-player races pay no coins.')] : []),
      go,
    ];
  }

  /** The track's medal targets, with the medal held and the best lap so far. */
  function medalTargets(t: TrackDefinition): HTMLElement {
    const box = element('div', 'medal-targets');
    const times = t.kind === 'path' ? t.data.timeTrial : null;
    if (!times) return box;
    const held = progress.medal(t.id);
    for (const medal of [...MEDALS].reverse()) {
      const earned = held !== null && MEDALS.indexOf(held) >= MEDALS.indexOf(medal);
      const row = element('div', 'medal-row' + (earned ? ' earned' : ''));
      row.append(
        element('span', 'medal-icon', MEDAL_ICONS[medal]),
        element('span', '', MEDAL_NAMES[medal]),
        element('span', 'medal-time', formatLapTime(times[medal])),
        element('span', 'medal-done', earned ? '✓' : ''),
      );
      box.append(row);
    }
    const best = progress.trialBest(t.id);
    box.append(element('p', 'menu-note', 'Your best lap ' + formatLapTime(best)));
    return box;
  }

  function timeTrial(): HTMLElement[] {
    const redraw = () => menus.showTimeTrial();
    const medalNote = (t: TrackDefinition) => {
      const held = progress.medal(t.id);
      return held ? MEDAL_ICONS[held] : '';
    };
    const go = element('div', 'menu-buttons row');
    go.append(
      button('Back', 'big-btn', () => menus.showTitle()),
      button('Start time trial', 'big-btn primary', () =>
        actions.timeTrial({ track: openTrack(), player: picks[0] }),
      ),
    );
    return [
      element('h2', '', 'Time trial'),
      element(
        'p',
        'menu-note',
        'Solo laps on one slot down the middle of the track, against your best-lap ghost. ' +
          'Each new medal pays coins once.',
      ),
      coinBadge(),
      element('h3', '', 'Track'),
      trackPicker(redraw, medalNote),
      medalTargets(openTrack()),
      playerPicker(0, redraw),
      go,
    ];
  }

  function settingsScreen(settings: Settings): HTMLElement[] {
    const redraw = () => menus.showSettings(settings);
    return [
      element('h2', '', 'Settings'),
      element('h3', '', 'Sound'),
      choiceRow(
        'Sound',
        [
          { value: false, text: 'On' },
          { value: true, text: 'Off' },
        ],
        settings.muted,
        (muted) => {
          settings.muted = muted;
          actions.setMuted(muted);
          redraw();
        },
      ),
      element('h3', '', 'Starting camera'),
      choiceRow(
        'Starting camera',
        CAMERA_NAMES.map((name) => ({ value: name, text: name.replace(' cam', '') })),
        settings.camera,
        (camera) => {
          settings.camera = camera;
          actions.setCamera(camera);
          redraw();
        },
      ),
      element('h3', '', 'Graphics'),
      choiceRow(
        'Graphics',
        [
          { value: 'quality' as const, text: 'Quality' },
          { value: 'performance' as const, text: 'Performance' },
        ],
        settings.graphics,
        (mode) => {
          settings.graphics = mode;
          actions.setGraphics(mode);
          redraw();
        },
      ),
      element(
        'p',
        'menu-note',
        'Performance lowers the resolution when the frame rate drops. Easier on laptops.',
      ),
      element('h3', '', 'Saved data'),
      element(
        'p',
        'menu-note',
        'Clears coins, cars, open tracks, medals, best laps, paints and these settings.',
      ),
      button('Reset saved data', 'big-btn danger', () => {
        if (confirm('Reset all progress (coins, cars, tracks, medals) and settings?')) {
          actions.resetSavedData();
        }
      }),
      (() => {
        const row = element('div', 'menu-buttons row');
        row.append(button('Back', 'big-btn', () => menus.showTitle()));
        return row;
      })(),
    ];
  }

  const menus: Menus = {
    showTitle: () => show('title', title),
    showQuickRace: () => {
      refreshPicks();
      keepPlayersApart();
      show('quickRace', quickRace);
    },
    showTimeTrial: () => {
      refreshPicks();
      show('timeTrial', timeTrial);
    },
    showSettings: (settings) => show('settings', () => settingsScreen(settings)),
    hide() {
      screen = null;
      root.hidden = true;
      document.body.classList.remove('in-menu');
    },
    get isOpen() {
      return screen !== null;
    },
    back() {
      if (screen === 'quickRace' || screen === 'timeTrial' || screen === 'settings') {
        menus.showTitle();
        return true;
      }
      return false;
    },
  };
  return menus;
}
