// Ties the debug tools together for main.ts: the menu, the overlays, the
// autopilot and the race speed. Without the tools switched on, every part of
// it leaves the game as it is.

import type * as THREE from 'three';
import type { Progress } from '../progress/progress';
import type { GraphicsMode } from '../render/graphics';
import type { GroupRace } from '../sim/groupRace';
import type { Race } from '../sim/race';
import { reloadTo } from '../ui/reopen';
import { autopilotThrottle, type AutopilotView } from './autopilot';
import { buildDebugMenu, type RaceTools } from './debugMenu';
import { saveDebugSettings, type DebugSettings } from './debugSettings';
import { createRivalOverlay } from './rivalOverlay';
import { createStatsOverlay } from './statsOverlay';

export interface DebugToolsDeps {
  settings: DebugSettings;
  graphicsMode: GraphicsMode;
  renderer: THREE.WebGLRenderer;
  progress: Progress;
  carIds: readonly string[];
  trackIds: readonly string[];
  /** Shows a menu screen; `back` is what Esc and the back button do. */
  showScreen(build: () => HTMLElement[], back: () => void): void;
  redrawScreen(build: () => HTMLElement[]): void;
}

export interface DebugTools {
  /** Opens the debug menu; `back` leaves it. */
  open(back: () => void): void;
  toggleStats(): void;
  /** How fast races run, 1 for real time. */
  readonly raceSpeed: number;
  /** The player's throttle: what they press, or the autopilot's choice. */
  throttle(race: AutopilotView, pressed: boolean): boolean;
  /** Call around everything a frame does, with the race being driven, if any. */
  frameStart(): void;
  frameEnd(race: Race | GroupRace | null): void;
}

export function createDebugTools(deps: DebugToolsDeps): DebugTools {
  const { settings } = deps;
  const tools: RaceTools = { autopilot: false, speed: 1 };
  const overridden = Object.keys(settings.graphics).length > 0;
  const stats = createStatsOverlay(
    deps.renderer,
    deps.graphicsMode + (overridden ? ' + overrides' : ''),
  );
  const rival = createRivalOverlay();

  function changed(): void {
    saveDebugSettings(settings);
    stats.setShown(settings.showStats);
  }
  stats.setShown(settings.showStats);

  return {
    open(back) {
      const build = () =>
        buildDebugMenu({
          ...deps,
          tools,
          changed,
          graphicsChanged() {
            saveDebugSettings(settings);
            reloadTo('debug');
          },
          redraw: () => deps.redrawScreen(build),
          back,
        });
      deps.showScreen(build, back);
    },
    toggleStats() {
      settings.showStats = !settings.showStats;
      changed();
    },
    get raceSpeed() {
      return tools.speed;
    },
    throttle: (race, pressed) => (tools.autopilot ? autopilotThrottle(race) : pressed),
    frameStart: () => stats.frameStart(performance.now()),
    frameEnd(race) {
      stats.frameEnd(performance.now());
      rival.update(settings.showRival ? race : null);
    },
  };
}
