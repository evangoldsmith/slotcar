// Loads and stores the save in localStorage under one key. If storage is
// blocked (private mode, embedded frames) the game still plays: progress then
// lasts for the visit only.

import { migrateSave } from './migrations';
import type { SaveData } from './saveData';

/** Shares the settings' prefix, so Settings → Reset saved data clears it too. */
const SAVE_KEY = 'flatout.save';

export function loadSave(starterCarId: string, startingCoins: number): SaveData {
  let stored: unknown = null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    stored = raw ? JSON.parse(raw) : null;
  } catch {
    stored = null;
  }
  return migrateSave(stored, starterCarId, startingCoins);
}

export function writeSave(save: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage is unavailable; progress lasts for this visit only.
  }
}
