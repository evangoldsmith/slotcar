// Upgrades a stored save to the current version, one version at a time. Each
// step takes the JSON of version n and returns version n + 1. There is one
// version so far; when the save's shape changes, bump SAVE_VERSION and add the
// step that converts the old shape here, so no player loses progress.

import { newSave, readSave, SAVE_VERSION, type SaveData } from './saveData';

type Json = Record<string, unknown>;

/** Step from each version to the next, keyed by the version it upgrades. */
const STEPS: Record<number, (save: Json) => Json> = {};

/**
 * Turns whatever was stored into a current save. Nothing stored, or something
 * unreadable, gives a fresh save; a save from a newer version of the game is
 * read as well as it can be.
 */
export function migrateSave(
  stored: unknown,
  starterCarId: string,
  startingCoins: number,
): SaveData {
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) {
    return newSave(starterCarId, startingCoins);
  }
  let save = stored as Json;
  let version = typeof save.version === 'number' ? save.version : 0;
  while (version < SAVE_VERSION) {
    const step = STEPS[version];
    if (!step) return newSave(starterCarId, startingCoins);
    save = step(save);
    version++;
  }
  return readSave(save, starterCarId, startingCoins);
}
