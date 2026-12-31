// How close a car is to flying off: the share of the load it can hold that it
// is under now, and a look ahead with the race's own physics at whether it
// stays in the slot. The HUD's dial and the expert rival use it. It reads the
// car's state and never changes it.

import type { CarState } from './car';
import type { CarPhysics } from './carStats';
import { sampleLane, type Lane } from './lane';
import {
  cornerLoad,
  crestFactor,
  effectiveGrip,
  longitudinalAcceleration,
  rampThrottle,
  steadyLoadLimit,
  updateSlip,
} from './physics';
import { FALL_WARNING_TIME, SIM_STEP } from './tuning';

const WARNING_STEPS = Math.ceil(FALL_WARNING_TIME / SIM_STEP);

/**
 * The car's corner load as a share of the load it can hold for good. At 1 its
 * slide levels out right at the slip limit; any more, for long enough, and it
 * comes off.
 */
export function loadShare(car: CarState): number {
  if (car.mode === 'tumbling' || car.cornerLoad === 0) return 0;
  return car.cornerLoad / steadyLoadLimit(car.definition.physics);
}

/**
 * True if the car stays in its slot when the throttle is held for `holdSteps`
 * steps and then let go, up to `steps` steps in all. `slipShare` is the share
 * of the slip limit it may use, 0 to 1.
 */
export function staysOn(
  car: CarState,
  lane: Lane,
  physics: CarPhysics,
  slipShare: number,
  holdSteps: number,
  steps: number,
): boolean {
  const slipAllowed = physics.slipLimit * slipShare;
  let speed = car.speed;
  let throttle = car.throttle;
  let slip = car.slip;
  let distance = car.distance;
  for (let step = 0; step < steps; step++) {
    throttle = rampThrottle(throttle, step < holdSteps, SIM_STEP);
    const slope = sampleLane(lane, distance).slope;
    speed = Math.max(
      0,
      speed + longitudinalAcceleration(speed, throttle, physics, slope, slip) * SIM_STEP,
    );
    distance += speed * SIM_STEP;
    const here = sampleLane(lane, distance);
    // Keep a margin off the crest limit the way it keeps one off the slip limit.
    if (crestFactor(speed, here.verticalCurvature) <= 1 - slipShare) return false;
    const grip = effectiveGrip(physics.grip, speed, here.verticalCurvature);
    slip = updateSlip(slip, cornerLoad(speed, here.curvature, grip), SIM_STEP);
    if (slip > slipAllowed) return false;
  }
  return true;
}

/** True if holding the throttle takes the car off within FALL_WARNING_TIME. */
export function comesOffIfHeld(car: CarState, lane: Lane): boolean {
  if (car.mode === 'tumbling') return false;
  return !staysOn(car, lane, car.definition.physics, 1, WARNING_STEPS, WARNING_STEPS);
}
