// The menu screens over the title backdrop: the title (see titleScreen.ts),
// the quick-race and time-trial setup (see raceSetup.ts), Settings
// (sound, starting camera, graphics, reset), and any screen another part of
// the game builds, like the cup screens (see cup/cupFlow.ts). This file keeps the choices
// between screens (players, track, laps, lane, rival, each player's car and
// color) and moves between the screens.

import type { Difficulty } from '../sim/ai';
import { CAR_CLASSES } from '../sim/carClass';
import { CUPS } from '../sim/cup/cups';
import { CAMERA_NAMES, type CameraName } from '../render/camera';
import type { CarDefinition, CarPaint } from '../sim/carStats';
import type { TrackDefinition } from '../sim/track';
import { MEDALS, type Medal } from '../progress/progression';
import type { Progress } from '../progress/progress';
import { byId } from './dom';
import { button, element, group, screenHeader, segmented } from './menuKit';
import type { PaintStore } from './paints';
import { buildRaceSetup, type SetupState } from './raceSetup';
import type { GraphicsMode, Settings } from './settings';
import { buildTitle, type TitleInfo } from './titleScreen';
import { formatCoins } from './unlocks';

/** Player 2's color when both players pick the same car and color. */
const CONTRAST_COLORS = ['#3a7bff', '#ff4d4d'];
/** Coins the temporary testing button adds. */
/** Testing tools show in the dev server, or anywhere with ?testing in the address. */
const SHOW_TESTING_TOOLS =
  import.meta.env.DEV || new URLSearchParams(location.search).has('testing');
const TEST_COINS = 100;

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
  openCups(): void;
  openGarage(): void;
  openSettings(): void;
  isMuted(): boolean;
  setMuted(muted: boolean): void;
  setCamera(camera: CameraName): void;
  setGraphics(mode: GraphicsMode): void;
  resetSavedData(): void;
}

export interface Menus {
  showTitle(): void;
  /** Opens quick race setup, with `car` (if owned) picked for player 1. */
  showQuickRace(car?: CarDefinition): void;
  showTimeTrial(): void;
  showSettings(settings: Settings): void;
  /** Shows a screen built elsewhere; `back` is what Esc does there. */
  showScreen(build: () => HTMLElement[], back: () => void): void;
  hide(): void;
  readonly isOpen: boolean;
  /** Esc: from a sub-screen back to the title. Returns false on the title itself. */
  back(): boolean;
}

type Screen = 'title' | 'quickRace' | 'timeTrial' | 'settings' | 'other';

export function createMenus(
  cars: readonly CarDefinition[],
  raceTracks: readonly TrackDefinition[],
  paints: PaintStore,
  progress: Progress,
  actions: MenuActions,
): Menus {
  const root = byId('menu');
  const panel = byId('menuPanel');
  let screen: Screen | null = null;
  /** What Esc does on a screen built elsewhere. */
  let otherBack: () => void = () => menus.showTitle();
  const starter = cars.find((car) => progress.ownsCar(car)) ?? cars[0];
  const state: SetupState = {
    twoPlayer: false,
    difficulty: 'normal',
    laps: raceTracks[0].laps,
    lane: 0,
    track: raceTracks[0],
    picks: [
      { car: starter, paint: paints.get(starter) },
      { car: starter, paint: { ...starter.defaultPaint } },
    ],
    choosing: 0,
  };

  // Clicks on menu buttons must not count as throttle presses or keep focus.
  root.addEventListener('click', (e) => {
    const target = (e.target as Element).closest('button');
    if (target && e.detail) target.blur();
  });

  /** Gives player 2 a different color if both would look the same. */
  function keepPlayersApart(): void {
    const [one, two] = state.picks;
    if (one.car.id === two.car.id && one.paint.body === two.paint.body) {
      const body = CONTRAST_COLORS.find((c) => c !== one.paint.body) ?? CONTRAST_COLORS[0];
      state.picks[1] = { ...two, paint: { ...two.paint, body } };
    }
  }

  /** Player 1's paint may have changed in the garage, and a save may have been reset. */
  function refreshPicks(): void {
    for (const index of [0, 1] as const) {
      if (!progress.ownsCar(state.picks[index].car)) {
        state.picks[index] = { car: starter, paint: { ...starter.defaultPaint } };
      }
    }
    state.picks[0] = { car: state.picks[0].car, paint: paints.get(state.picks[0].car) };
    keepPlayersApart();
  }

  function show(next: Screen, build: () => HTMLElement[]): void {
    screen = next;
    root.hidden = false;
    root.dataset.screen = next;
    document.body.classList.add('in-menu');
    panel.replaceChildren(...build());
    root.scrollTop = 0;
  }

  /** Redraws the current screen in place, keeping the scroll position. */
  function redraw(build: () => HTMLElement[]): void {
    const scroll = root.scrollTop;
    panel.replaceChildren(...build());
    root.scrollTop = scroll;
  }

  /** Cup levels won, each a trophy. */
  const cupTrophies = () =>
    CUPS.reduce(
      (sum, cup) => sum + CAR_CLASSES.filter(({ id }) => progress.cupBest(cup.id, id) === 1).length,
      0,
    );

  function titleInfo(): TitleInfo {
    const medalCounts: Record<Medal, number> = { bronze: 0, silver: 0, gold: 0 };
    for (const track of raceTracks) {
      const held = progress.medal(track.id);
      if (!held) continue;
      for (const medal of MEDALS.slice(0, MEDALS.indexOf(held) + 1)) medalCounts[medal]++;
    }
    const earned = medalCounts.bronze + medalCounts.silver + medalCounts.gold;
    const nextCar = cars
      .filter((car) => !progress.ownsCar(car))
      .map((car) => ({ car, price: progress.price(car) ?? 0 }))
      .sort((a, b) => a.price - b.price)[0];
    const garageNote = !nextCar
      ? 'Every car is yours'
      : nextCar.price <= progress.coins
        ? `You can buy the ${nextCar.car.name}`
        : `${formatCoins(nextCar.price - progress.coins)} more for the ${nextCar.car.name}`;
    const track = progress.isTrackOpen(state.track.id) ? state.track : raceTracks[0];
    return {
      coins: progress.coins,
      medalCounts,
      carsOwned: cars.filter((car) => progress.ownsCar(car)).length,
      carsTotal: cars.length,
      tracksOpen: raceTracks.filter((t) => progress.isTrackOpen(t.id)).length,
      tracksTotal: raceTracks.length,
      quickRaceNote: `${track.name} · ${state.laps} laps`,
      cupsNote: `Trophies ${cupTrophies()} of ${CUPS.length * CAR_CLASSES.length}`,
      timeTrialNote: `Medals ${earned} of ${raceTracks.length * MEDALS.length}`,
      garageNote,
      muted: actions.isMuted(),
    };
  }

  function title(): HTMLElement[] {
    return buildTitle(titleInfo(), {
      quickRace: () => menus.showQuickRace(),
      cups: actions.openCups,
      timeTrial: () => menus.showTimeTrial(),
      garage: actions.openGarage,
      settings: actions.openSettings,
      toggleSound: () => {
        actions.setMuted(!actions.isMuted());
        redraw(title);
      },
    });
  }

  function raceSetup(mode: 'quickRace' | 'timeTrial'): HTMLElement[] {
    const build = () => raceSetup(mode);
    return buildRaceSetup({
      mode,
      state,
      cars,
      tracks: raceTracks,
      progress,
      paints,
      redraw: () => redraw(build),
      back: () => menus.showTitle(),
      start: () => {
        const [one, two] = state.picks;
        if (mode === 'timeTrial') {
          actions.timeTrial({ track: state.track, player: one });
          return;
        }
        actions.quickRace({
          twoPlayer: state.twoPlayer,
          track: state.track,
          players: state.twoPlayer ? [one, two] : [one],
          difficulty: state.difficulty,
          laps: state.laps,
          lane: state.lane,
        });
      },
      pickCar(index, car) {
        state.picks[index] = {
          car,
          paint: index === 0 ? paints.get(car) : { ...car.defaultPaint },
        };
        keepPlayersApart();
        redraw(build);
      },
      pickColor(index, color) {
        const pick = state.picks[index];
        const paint = { ...pick.paint, body: color };
        state.picks[index] = { ...pick, paint };
        if (index === 0 && progress.ownsCar(pick.car)) paints.set(pick.car, paint);
        redraw(build);
      },
    });
  }

  function settingsScreen(settings: Settings): HTMLElement[] {
    const build = () => settingsScreen(settings);

    /** The Testing section: the coin count, a coin top-up and an unlock-everything button. */
    function testingTools(): HTMLElement[] {
      return [
        element('span', 'menu-label', 'Testing'),
        element('p', 'menu-note', `You have ${formatCoins(progress.coins)}.`),
        button(`+${TEST_COINS} coins`, 'big-btn', () => {
          progress.addTestCoins(TEST_COINS);
          redraw(build);
        }),
        button('Unlock all cars and tracks', 'big-btn', () => {
          progress.unlockAll(
            cars.map((car) => car.id),
            raceTracks.map((track) => track.id),
          );
          redraw(build);
        }),
      ];
    }
    const card = element('div', 'settings-card');
    card.append(
      group(
        'Sound',
        segmented(
          'Sound',
          [
            { value: false, text: 'On' },
            { value: true, text: 'Off' },
          ],
          settings.muted,
          (muted) => {
            settings.muted = muted;
            actions.setMuted(muted);
            redraw(build);
          },
        ),
      ),
      group(
        'Starting camera',
        segmented(
          'Starting camera',
          CAMERA_NAMES.map((name) => ({ value: name, text: name.replace(' cam', '') })),
          settings.camera,
          (camera) => {
            settings.camera = camera;
            actions.setCamera(camera);
            redraw(build);
          },
        ),
      ),
      group(
        'Graphics',
        segmented(
          'Graphics',
          [
            { value: 'quality' as const, text: 'Quality' },
            { value: 'performance' as const, text: 'Performance' },
          ],
          settings.graphics,
          (mode) => {
            settings.graphics = mode;
            actions.setGraphics(mode);
            redraw(build);
          },
        ),
      ),
      element(
        'p',
        'menu-note',
        'Performance lowers the resolution when the frame rate drops. Easier on phones and laptops.',
      ),
      // Testing tools, so parts and cars can be tried without racing for coins: shown
      // in the dev server, or on the live site with ?testing in the address.
      ...(SHOW_TESTING_TOOLS ? testingTools() : []),
      element('span', 'menu-label', 'Saved data'),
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
    );
    return [screenHeader('Settings', null, () => menus.showTitle()), card];
  }

  const menus: Menus = {
    showTitle: () => show('title', title),
    showQuickRace: (car) => {
      if (car && progress.ownsCar(car)) state.picks[0] = { car, paint: paints.get(car) };
      refreshPicks();
      show('quickRace', () => raceSetup('quickRace'));
    },
    showTimeTrial: () => {
      refreshPicks();
      state.choosing = 0;
      show('timeTrial', () => raceSetup('timeTrial'));
    },
    showSettings: (settings) => show('settings', () => settingsScreen(settings)),
    showScreen(build, back) {
      otherBack = back;
      show('other', build);
    },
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
      if (screen === 'other') {
        otherBack();
        return true;
      }
      return false;
    },
  };
  return menus;
}
