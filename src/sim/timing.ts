// Race clock and lap timing. The clock starts on the player's first throttle
// press and advances one fixed step at a time, so lap times are exact
// multiples of the step and never depend on the frame rate.

/** The cars that race and are timed. (Ghosts replay a lap; they are not timed.) */
export type RacerId = 'player' | 'rival';

export interface CarTiming {
  /** Race clock time when the current lap began, seconds. */
  lapStartTime: number;
  /** Most recent completed lap, seconds, or null before the first. */
  lastLap: number | null;
  /** Fastest completed lap, seconds, or null before the first. */
  bestLap: number | null;
  /** Number of times this car has deslotted. */
  deslots: number;
}

export interface Timing {
  /** False until the first throttle press. */
  started: boolean;
  /** Seconds since the start. */
  clock: number;
  readonly cars: Record<RacerId, CarTiming>;
}

function createCarTiming(): CarTiming {
  return { lapStartTime: 0, lastLap: null, bestLap: null, deslots: 0 };
}

export function createTiming(): Timing {
  return {
    started: false,
    clock: 0,
    cars: { player: createCarTiming(), rival: createCarTiming() },
  };
}

export function startClock(timing: Timing): void {
  timing.started = true;
  for (const car of Object.values(timing.cars)) car.lapStartTime = timing.clock;
}

export function advanceClock(timing: Timing, dt: number): void {
  if (timing.started) timing.clock += dt;
}

/** Time into the current lap, seconds (0 before the start). */
export function currentLapTime(timing: Timing, car: RacerId): number {
  return timing.started ? timing.clock - timing.cars[car].lapStartTime : 0;
}

export interface LapResult {
  lapTime: number;
  isNewBest: boolean;
}

/** Closes the current lap at the current clock time and starts the next one. */
export function completeLap(timing: Timing, car: RacerId): LapResult {
  const t = timing.cars[car];
  const lapTime = timing.clock - t.lapStartTime;
  t.lapStartTime = timing.clock;
  t.lastLap = lapTime;
  const isNewBest = t.bestLap === null || lapTime < t.bestLap;
  if (isNewBest) t.bestLap = lapTime;
  return { lapTime, isNewBest };
}

export function countDeslot(timing: Timing, car: RacerId): void {
  timing.cars[car].deslots++;
}
