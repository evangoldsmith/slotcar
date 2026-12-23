// Best laps per car for test drives, and which one to show as the ghost: the
// current car's own best, so you race yourself. Right after a car swap, until
// the new car has a lap, the previous car's best stands in, so you can see
// where the new car gains and loses time against the old one.

import type { GhostLap } from './ghost';

export interface LapRecords {
  /** Stores the lap if it is the car's best so far. Returns true if it was. */
  submit(lap: GhostLap): boolean;
  best(carId: string): GhostLap | undefined;
  /** Forgets every lap, e.g. because the cars now drive differently. */
  clear(): void;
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
    clear: () => bests.clear(),
    ghostFor(currentCarId, previousCarId) {
      return bests.get(currentCarId) ?? (previousCarId ? bests.get(previousCarId) : undefined);
    },
  };
}
