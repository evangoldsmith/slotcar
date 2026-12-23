// Ghost laps. Because the sim is deterministic, a lap is stored as just the
// car's state when the lap began plus the throttle (on or off) for every step
// of the lap. Replaying those inputs from that state reproduces the lap
// exactly, deslots included.
//
// A lap starts after the step in which the race started or the car crossed
// the line, and ends with the step in which it next crosses the line.

import type { Floor } from './floor';
import { cloneCar, type CarState } from './car';
import type { Lane } from './lane';
import { stepCar } from './physics';
import type { RaceEvent } from './race';
import { createRng } from './rng';
import { SIM_STEP } from './tuning';

/** Seed for a ghost's crash spin. It only changes how a ghost tumbles, never its lap time. */
const GHOST_CRASH_SEED = 1;

export interface GhostLap {
  /** The car as the lap began (id 'ghost'). Its definition says which car drove it. */
  readonly start: CarState;
  /** Throttle for each step of the lap, 1 = held. */
  readonly throttle: Uint8Array;
  /** Lap time, seconds. */
  readonly lapTime: number;
}

export interface LapRecorder {
  /**
   * Call once after every race step with the throttle used in it, the player's
   * state after it and the step's events. Returns the lap just completed, if any.
   */
  afterStep(throttle: boolean, player: CarState, events: readonly RaceEvent[]): GhostLap | null;
}

export function createLapRecorder(): LapRecorder {
  let start: CarState | null = null;
  let throttle: number[] = [];

  return {
    afterStep(held, player, events) {
      let completed: GhostLap | null = null;
      if (start) throttle.push(held ? 1 : 0);
      for (const event of events) {
        if (event.type === 'lapComplete' && event.car === 'player' && start) {
          completed = { start, throttle: Uint8Array.from(throttle), lapTime: event.lapTime };
        }
        if (
          event.type === 'raceStart' ||
          (event.type === 'lapComplete' && event.car === 'player')
        ) {
          start = cloneCar(player, 'ghost');
          throttle = [];
        }
      }
      return completed;
    },
  };
}

export interface GhostReplay {
  /** The ghost car, for the renderer. */
  readonly car: CarState;
  /** False before the first restart and once the recorded lap has run out. */
  readonly active: boolean;
  /** Puts the ghost back where its lap began. Call when the player starts a lap. */
  restart(): void;
  /** Replays one step of the lap. */
  step(): void;
}

export function createGhostReplay(lap: GhostLap, lane: Lane, floor?: Floor): GhostReplay {
  let car = cloneCar(lap.start);
  let next = 0;
  let active = false;
  let rng = createRng(GHOST_CRASH_SEED);
  return {
    get car() {
      return car;
    },
    get active() {
      return active;
    },
    restart() {
      car = cloneCar(lap.start);
      next = 0;
      active = true;
      rng = createRng(GHOST_CRASH_SEED);
    },
    step() {
      if (!active) return;
      if (next >= lap.throttle.length) {
        active = false;
        return;
      }
      stepCar(car, lane, lap.throttle[next] === 1, SIM_STEP, true, rng, floor);
      next++;
    },
  };
}
