// The debug menu's screen: the frame-rate counter and graphics overrides for
// finding what is slow, the driving physics sliders, a rival read-out, autopilot and race speed for getting
// through races quickly, and shortcuts for coins and unlocks.

import type { GraphicsProfile } from '../render/graphics';
import type { Progress } from '../progress/progress';
import { button, element, group, screenHeader, segmented, type Choice } from '../ui/menuKit';
import { formatCoins } from '../ui/unlocks';
import type { DebugSettings } from './debugSettings';

/** Coins one press of the coin button adds. */
const TEST_COINS = 1000;
/** Race speeds to pick from, 1 for real time. */
const RACE_SPEEDS = [0.25, 1, 2, 4] as const;

/** Switches that last only until the page reloads, so a real race is never driven by accident. */
export interface RaceTools {
  autopilot: boolean;
  /** How fast races run, 1 for real time. */
  speed: number;
}

export interface DebugMenuDeps {
  settings: DebugSettings;
  tools: RaceTools;
  progress: Progress;
  carIds: readonly string[];
  trackIds: readonly string[];
  /** A setting changed: save it and apply it. */
  changed(): void;
  /** The graphics changed: save, then reload the page, back to this menu. */
  graphicsChanged(): void;
  /** Draws the screen again in place. */
  redraw(): void;
  back(): void;
}

const ON_OFF = [
  { value: true, text: 'On' },
  { value: false, text: 'Off' },
];

export function buildDebugMenu(deps: DebugMenuDeps): HTMLElement[] {
  const { settings, tools, progress } = deps;

  function choice<T>(
    label: string,
    choices: readonly Choice<T>[],
    chosen: T,
    pick: (value: T) => void,
  ): HTMLElement {
    return group(
      label,
      segmented(label, choices, chosen, (value) => {
        pick(value);
        deps.changed();
        deps.redraw();
      }),
    );
  }

  /** One part of the graphics mode: 'Auto' leaves it to the mode in Settings. */
  function override<K extends keyof GraphicsProfile>(
    label: string,
    part: K,
    choices: readonly Choice<GraphicsProfile[K]>[],
  ): HTMLElement {
    const all: Choice<GraphicsProfile[K] | undefined>[] = [
      { value: undefined, text: 'Auto' },
      ...choices,
    ];
    return group(
      label,
      segmented(label, all, settings.graphics[part], (value) => {
        // Undefined isn't stored, so after the reload the mode decides again.
        settings.graphics[part] = value;
        deps.graphicsChanged();
      }),
    );
  }

  /** A button that changes the saved game, then shows the result. */
  const act = (text: string, action: () => void) =>
    button(text, 'big-btn', () => {
      action();
      deps.redraw();
    });

  const card = element('div', 'settings-card');
  card.append(
    element('h3', 'debug-heading', 'Performance'),
    choice('Frame rate counter', ON_OFF, settings.showStats, (on) => (settings.showStats = on)),
    choice('Smooth motion', ON_OFF, settings.smoothMotion, (on) => (settings.smoothMotion = on)),
    override('Scenery detail', 'detail', [
      { value: 'light', text: 'Light' },
      { value: 'full', text: 'Full' },
    ]),
    override('Shadows', 'shadows', [
      { value: 'live', text: 'Live' },
      { value: 'once', text: 'Drawn once' },
      { value: 'off', text: 'Off' },
    ]),
    override('Highest resolution', 'maxPixelRatio', [
      { value: 1, text: '1×' },
      { value: 1.5, text: '1.5×' },
      { value: 2, text: '2×' },
    ]),
    override('Lower resolution when slow', 'adaptiveResolution', ON_OFF),
    override('Edge smoothing', 'antialias', ON_OFF),
    element(
      'p',
      'menu-note',
      'Auto follows the graphics mode in Settings. Changing detail, shadows, resolution or edges reloads the game.',
    ),

    element('h3', 'debug-heading', 'Racing'),
    choice(
      'Driving physics',
      ON_OFF,
      settings.customDriving,
      (on) => (settings.customDriving = on),
    ),
    element(
      'p',
      'menu-note',
      'On shows sliders during a race. While any of them is moved, races pay no coins and laps earn no medals or records. Cups still count.',
    ),
    choice('Rival info', ON_OFF, settings.showRival, (on) => (settings.showRival = on)),
    choice('Autopilot', ON_OFF, tools.autopilot, (on) => (tools.autopilot = on)),
    choice(
      'Race speed',
      RACE_SPEEDS.map((speed) => ({ value: speed as number, text: `${speed}×` })),
      tools.speed,
      (speed) => (tools.speed = speed),
    ),
    element('p', 'menu-note', 'Autopilot and race speed go back to normal when the page reloads.'),

    element('h3', 'debug-heading', 'Progress'),
    element('p', 'menu-note', `You have ${formatCoins(progress.coins)}.`),
    act(`+${TEST_COINS} coins`, () => progress.addTestCoins(TEST_COINS)),
    act('Set coins to 0', () => progress.addTestCoins(-progress.coins)),
    act('Unlock all cars and tracks', () => progress.unlockAll(deps.carIds, deps.trackIds)),
    act('Open all cup levels', () => progress.openAllCups()),
  );
  return [screenHeader('Debug', null, deps.back), card];
}
