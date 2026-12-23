// Upgrades a stored save to the current version, one version at a time. Each
// step takes the JSON of version n and returns version n + 1. There is one
// version per change; when the save's shape changes, bump SAVE_VERSION and add
// the step that converts the old shape here, so no player loses progress.

import { newSave, readSave, SAVE_VERSION, type SaveData } from './saveData';

type Json = Record<string, unknown>;

/** Car ids that were replaced, old id to new id. Version 2: the M2 became the E30 M3. */
const RENAMED_CARS: Readonly<Record<string, string>> = { m2: 'm3' };

const renameCar = (id: unknown): unknown =>
  typeof id === 'string' ? (RENAMED_CARS[id] ?? id) : id;

/** Version 1 to 2: an owned or painted M2, and a best lap set in it, carry over to the M3. */
function renameCars(save: Json): Json {
  const isObject = (value: unknown): value is Json =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
  const paints = isObject(save.paints)
    ? Object.fromEntries(Object.entries(save.paints).map(([id, paint]) => [renameCar(id), paint]))
    : save.paints;
  const trialBests = isObject(save.trialBests)
    ? Object.fromEntries(
        Object.entries(save.trialBests).map(([track, best]) => [
          track,
          isObject(best) ? { ...best, carId: renameCar(best.carId) } : best,
        ]),
      )
    : save.trialBests;
  return {
    ...save,
    version: 2,
    ownedCars: Array.isArray(save.ownedCars) ? save.ownedCars.map(renameCar) : save.ownedCars,
    paints,
    trialBests,
  };
}

/** Step from each version to the next, keyed by the version it upgrades. */
/** Version 2 to 3: parts arrive; nobody owns any yet. */
const addParts = (save: Json): Json => ({ ...save, version: 3, parts: {} });

/** Version 3 to 4: car classes arrive; no class stage is won yet. */
const addClassWins = (save: Json): Json => ({ ...save, version: 4, classWins: {} });

/** Version 4 to 5: race best laps are kept; none are set yet. */
const addRaceBests = (save: Json): Json => ({ ...save, version: 5, raceBests: {} });

/** Version 5 to 6: cups arrive; none has been raced yet. */
const addCups = (save: Json): Json => ({ ...save, version: 6, cups: {} });

/**
 * Version 6 to 7: every car got slower, so best laps from before could never be
 * beaten. They are cleared; medals, coins and everything else stay.
 */
const clearBestLaps = (save: Json): Json => ({
  ...save,
  version: 7,
  trialBests: {},
  raceBests: {},
});

/**
 * Version 7 to 8: cups went from eight drivers to four. A place from 1st to
 * 4th still stands; anything lower becomes last.
 */
const shrinkCupField = (save: Json): Json => ({
  ...save,
  version: 8,
  cups: Object.fromEntries(
    Object.entries((save.cups ?? {}) as Json).map(([level, place]) => [
      level,
      typeof place === 'number' ? Math.min(place, 4) : place,
    ]),
  ),
});

const STEPS: Record<number, (save: Json) => Json> = {
  1: renameCars,
  2: addParts,
  3: addClassWins,
  4: addRaceBests,
  5: addCups,
  6: clearBestLaps,
  7: shrinkCupField,
};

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
