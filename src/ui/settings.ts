// Player settings that last between visits: sound on or off, the camera a
// race starts with and the graphics mode. Stored in localStorage; if storage is blocked (private
// mode, embedded frames) the defaults simply apply each visit.

import { CAMERA_NAMES, type CameraName } from '../render/camera';

/** Every key this game stores starts with this, so a reset can find them all. */
const STORAGE_PREFIX = 'flatout.';
const SETTINGS_KEY = STORAGE_PREFIX + 'settings';

/**
 * 'quality' always draws at the screen's full resolution. 'performance'
 * lowers the resolution while frames run slow, which is easier on phones
 * and laptops; it is the default on touch screens.
 */
export type GraphicsMode = 'quality' | 'performance';
export const GRAPHICS_MODES: readonly GraphicsMode[] = ['quality', 'performance'];

export interface Settings {
  muted: boolean;
  camera: CameraName;
  graphics: GraphicsMode;
}

/** Phones and tablets (a coarse pointer) start in performance mode, to hold the frame rate. */
const defaultGraphics = (): GraphicsMode => {
  try {
    return matchMedia('(pointer: coarse)').matches ? 'performance' : 'quality';
  } catch {
    return 'quality';
  }
};

const DEFAULTS: Settings = { muted: false, camera: CAMERA_NAMES[0], graphics: defaultGraphics() };

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULTS };
    const saved = JSON.parse(raw) as Partial<Settings>;
    return {
      muted: typeof saved.muted === 'boolean' ? saved.muted : DEFAULTS.muted,
      camera: CAMERA_NAMES.find((name) => name === saved.camera) ?? DEFAULTS.camera,
      graphics: GRAPHICS_MODES.find((mode) => mode === saved.graphics) ?? DEFAULTS.graphics,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage is unavailable; the setting lasts for this visit only.
  }
}

/** Forgets everything this game has stored. Best laps, ghosts and paints live in memory, so the caller reloads. */
export function clearSavedData(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(STORAGE_PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // Nothing stored.
  }
}
