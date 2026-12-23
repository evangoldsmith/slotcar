// Whether the debug tools exist, and what is switched on in them. They exist
// in the dev server, and on the live site with ?testing in the address.
// Stored in localStorage like the player's settings, so an A/B test survives
// the reload a graphics change needs. Without the tools, nothing here applies.

import type { GraphicsProfile } from '../render/graphics';
import { STORAGE_PREFIX } from '../ui/settings';

const DEBUG_KEY = STORAGE_PREFIX + 'debug';

export const debugAvailable = (): boolean =>
  import.meta.env.DEV || new URLSearchParams(location.search).has('testing');

export interface DebugSettings {
  /** The frame-rate counter. */
  showStats: boolean;
  /** The rival's driving style, skill and gap, during a race. */
  showRival: boolean;
  /** Draw cars part-way between simulation steps (render/carMotion.ts). */
  smoothMotion: boolean;
  /** Parts of the graphics mode replaced to see what each one costs. */
  graphics: Partial<GraphicsProfile>;
}

const defaults = (): DebugSettings => ({
  showStats: false,
  showRival: false,
  smoothMotion: true,
  graphics: {},
});

export function loadDebugSettings(available: boolean): DebugSettings {
  if (!available) return defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(DEBUG_KEY) ?? '{}') as Partial<DebugSettings>;
    return { ...defaults(), ...saved };
  } catch {
    return defaults();
  }
}

export function saveDebugSettings(settings: DebugSettings): void {
  try {
    localStorage.setItem(DEBUG_KEY, JSON.stringify(settings));
  } catch {
    // Storage is unavailable; the choice lasts for this visit only.
  }
}
