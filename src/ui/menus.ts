// The menu screens over the title backdrop: the title (Quick race, Garage,
// Settings), the quick-race setup (one or two players, track, and a car and
// color for each player) and Settings (sound, starting camera, graphics,
// reset).

import type { Difficulty } from '../sim/ai';
import { CAMERA_NAMES, type CameraName } from '../render/camera';
import type { CarDefinition, CarPaint } from '../sim/carStats';
import type { TrackDefinition } from '../sim/track';
import { byId } from './dom';
import { isCarUnlocked } from './garage';
import { PALETTE, type PaintStore } from './paints';
import type { GraphicsMode, Settings } from './settings';

/** Tracks that are coming later, shown greyed out in the quick-race list. */
const UPCOMING_TRACKS = ['Harbor Street Circuit'];
/** Player 2's color when both players pick the same car and color. */
const CONTRAST_COLORS = ['#3a7bff', '#ff4d4d'];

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
}

export interface MenuActions {
  quickRace(choice: QuickRaceChoice): void;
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
  actions: MenuActions,
): Menus {
  const root = byId('menu');
  const panel = byId('menuPanel');
  let screen: 'title' | 'quickRace' | 'settings' | null = null;
  let twoPlayer = false;
  let difficulty: Difficulty = 'normal';
  let track = raceTracks[0];
  const starter = cars.find(isCarUnlocked) ?? cars[0];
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

  function show(next: typeof screen, build: () => HTMLElement[]): void {
    screen = next;
    root.hidden = false;
    document.body.classList.add('in-menu');
    panel.replaceChildren(...build());
    panel.scrollTop = 0;
  }

  function title(): HTMLElement[] {
    const heading = element('h1');
    heading.append('Flat Out', element('small', '', 'Slot Racing'));
    const list = element('div', 'menu-buttons');
    list.append(
      button('Quick race', 'big-btn primary', () => menus.showQuickRace()),
      button('Garage', 'big-btn', () => actions.openGarage()),
      button('Settings', 'big-btn', () => actions.openSettings()),
    );
    return [heading, list];
  }

  function playerPicker(index: 0 | 1): HTMLElement {
    const pick = picks[index];
    const box = element('div', 'menu-player');
    box.append(element('h3', '', twoPlayer ? `Player ${index + 1}` : 'Your car'));
    box.append(
      choiceRow(
        `Player ${index + 1} car`,
        cars.map((car) => ({
          value: car,
          text: car.name.replace(/^(Honda|BMW|Porsche) /, ''),
          disabled: !isCarUnlocked(car),
          note: isCarUnlocked(car) ? '' : 'Locked',
        })),
        pick.car,
        (car) => {
          picks[index] = { car, paint: index === 0 ? paints.get(car) : { ...car.defaultPaint } };
          keepPlayersApart();
          menus.showQuickRace();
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
        menus.showQuickRace();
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
    const tracks = choiceRow(
      'Track',
      [
        ...raceTracks.map((t) => ({ value: t.id, text: t.name })),
        ...UPCOMING_TRACKS.map((name) => ({
          value: name,
          text: name,
          disabled: true,
          note: 'Coming soon',
        })),
      ],
      track.id,
      (id) => {
        track = raceTracks.find((t) => t.id === id) ?? track;
        menus.showQuickRace();
      },
      'track-list',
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
    pickers.append(playerPicker(0));
    if (twoPlayer) pickers.append(playerPicker(1));
    const go = element('div', 'menu-buttons row');
    go.append(
      button('Back', 'big-btn', () => menus.showTitle()),
      button('Start race', 'big-btn primary', () =>
        actions.quickRace({
          twoPlayer,
          track,
          players: twoPlayer ? [...picks] : [picks[0]],
          difficulty,
        }),
      ),
    );
    return [
      heading,
      element('h3', '', 'Players'),
      players,
      element('h3', '', 'Track'),
      tracks,
      ...(twoPlayer ? [] : [element('h3', '', 'Rival'), rivalLevel]),
      pickers,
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
      element('p', 'menu-note', 'Clears best laps, ghosts, paints and these settings.'),
      button('Reset saved data', 'big-btn danger', () => {
        if (confirm('Reset best laps, ghosts, paints and settings?')) actions.resetSavedData();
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
      picks[0] = { car: picks[0].car, paint: paints.get(picks[0].car) };
      keepPlayersApart();
      show('quickRace', quickRace);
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
      if (screen === 'quickRace' || screen === 'settings') {
        menus.showTitle();
        return true;
      }
      return false;
    },
  };
  return menus;
}
