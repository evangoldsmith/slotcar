// Best laps per car for the test track, and which one to show as the ghost:
// the previous car's best lap, so swapping cars shows exactly where each one
// gains and loses time; until there is one, the current car's own best.

import type { GhostLap } from './ghost';

export interface LapRecords {
  /** Stores the lap if it is the car's best so far. Returns true if it was. */
  submit(lap: GhostLap): boolean;
  best(carId: string): GhostLap | undefined;
  /** The lap to show as the ghost while driving `currentCarId`. */
  ghostFor(currentCarId: string, previousCarId: string | null): GhostLap | undefined;
}

export function createLapRecords(): LapRecords {
  const bests = new Map<string, GhostLap>();
  return {
    submit(lap) {
      const id = lap.start.definition.id;
      const current = bests.get(id);
      if (current && current.lapTime <= lap.lapTime) return false;
      bests.set(id, lap);
      return true;
    },
    best: (carId) => bests.get(carId),
    ghostFor(currentCarId, previousCarId) {
      return (previousCarId && bests.get(previousCarId)) || bests.get(currentCarId);
    },
  };
}
