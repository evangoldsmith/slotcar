// The start lights. The first throttle press arms them and releasing it
// begins the sequence: three reds come on one by one, then, after a seeded
// random hold, green. Throttle while the reds are showing is a jump start.

import type { Rng } from './rng';
import {
  START_HOLD_MIN,
  START_HOLD_RANGE,
  START_LIGHT_COUNT,
  START_LIGHT_INTERVAL,
} from './tuning';

/**
 * grid: waiting for the first press. armed: pressed, waiting for release.
 * lights: the reds are coming on. green: the race is on.
 */
export type StartPhase = 'grid' | 'armed' | 'lights' | 'green';

export interface StartLights {
  phase: StartPhase;
  /** Seconds since the sequence began (0 before). */
  time: number;
  /** Red lights showing, 0 to START_LIGHT_COUNT. */
  reds: number;
  /** When green comes on, seconds after the sequence began. */
  readonly greenAt: number;
  /** True once the player has pressed the throttle before green. */
  jumpStart: boolean;
}

export type StartLightEvent =
  { type: 'startLight'; reds: number } | { type: 'jumpStart' } | { type: 'green' };

export function createStartLights(rng: Rng): StartLights {
  return {
    phase: 'grid',
    time: 0,
    reds: 0,
    greenAt: START_LIGHT_COUNT * START_LIGHT_INTERVAL + START_HOLD_MIN + rng() * START_HOLD_RANGE,
    jumpStart: false,
  };
}

/** Advances the lights by one step with the player's throttle, returning what changed. */
export function stepStartLights(
  lights: StartLights,
  throttleHeld: boolean,
  dt: number,
): StartLightEvent[] {
  const events: StartLightEvent[] = [];
  switch (lights.phase) {
    case 'grid':
      if (throttleHeld) lights.phase = 'armed';
      break;
    case 'armed':
      if (!throttleHeld) lights.phase = 'lights';
      break;
    case 'lights': {
      if (throttleHeld && !lights.jumpStart) {
        lights.jumpStart = true;
        events.push({ type: 'jumpStart' });
      }
      lights.time += dt;
      const reds = Math.min(START_LIGHT_COUNT, Math.floor(lights.time / START_LIGHT_INTERVAL));
      if (reds > lights.reds) {
        lights.reds = reds;
        events.push({ type: 'startLight', reds });
      }
      if (lights.time >= lights.greenAt) {
        lights.phase = 'green';
        events.push({ type: 'green' });
      }
      break;
    }
    case 'green':
      break;
  }
  return events;
}
