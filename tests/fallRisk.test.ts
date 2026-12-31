// The dial's numbers have to be true: the load share against what the car can
// really hold, and the warning against what the race does if GO stays held.

import { describe, expect, it } from 'vitest';
import { createCar, type CarState } from '../src/sim/car';
import { getCar } from '../src/sim/cars';
import { expertWantsThrottle } from '../src/sim/expertDriver';
import { comesOffIfHeld, loadShare } from '../src/sim/fallRisk';
import type { Lane } from '../src/sim/lane';
import { steadyLoadLimit, stepCar } from '../src/sim/physics';
import { createRng } from '../src/sim/rng';
import { buildTrack } from '../src/sim/track';
import { findTrack } from '../src/sim/tracks';
import { FALL_WARNING_TIME, SIM_STEP } from '../src/sim/tuning';

const LANE = buildTrack(findTrack('pinewood-park')).lanes[0];
const CAR = getCar('civic-type-r');
const STEPS = Math.ceil(FALL_WARNING_TIME / SIM_STEP);

/** What the race itself does with a copy of this car if GO stays held. */
function fliesOff(car: CarState, lane: Lane): boolean {
  const copy = structuredClone(car);
  const rng = createRng(1);
  for (let step = 0; step < STEPS; step++) {
    if (stepCar(copy, lane, true, SIM_STEP, true, rng).includes('deslot')) return true;
  }
  return false;
}

describe('fall risk', () => {
  it('is 1 at the load the car can only just hold, and 0 when it is off the track', () => {
    const car = createCar('player', CAR, 0);
    expect(loadShare(car)).toBe(0);
    car.cornerLoad = steadyLoadLimit(CAR.physics);
    expect(loadShare(car)).toBe(1);
    car.mode = 'tumbling';
    expect(loadShare(car)).toBe(0);
    expect(comesOffIfHeld(car, LANE)).toBe(false);
  });

  it('warns exactly when holding on takes the car off, whatever the driver did before', () => {
    const rng = createRng(4);
    const car = createCar('player', CAR, 0);
    let warned = 0;
    let slidFreely = 0;
    let boldness = 1;
    for (let step = 0; step < 60 / SIM_STEP; step++) {
      // A driver who is careful at times and drives itself off at others.
      if (step % 90 === 0) boldness = 0.55 + rng() * 0.75;
      stepCar(
        car,
        LANE,
        expertWantsThrottle(car, LANE, CAR.physics, boldness),
        SIM_STEP,
        true,
        rng,
      );
      if (car.mode === 'tumbling' || step % 5 !== 0) continue;
      const warning = comesOffIfHeld(car, LANE);
      expect(warning).toBe(fliesOff(car, LANE));
      if (warning) warned++;
      else if (car.slip > 0) slidFreely++;
    }
    // Both happened often, so the comparison above means something.
    expect(warned).toBeGreaterThan(50);
    expect(slidFreely).toBeGreaterThan(50);
  });
});
