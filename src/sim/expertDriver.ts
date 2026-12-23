// The expert rival, for the hardest difficulty. Before each step it imagines
// holding the throttle for that step and then lifting, using the same physics
// as the race. It keeps the throttle on only if that never lets the slide
// build past its chosen share of the car's slip limit: it drives right on the
// edge of a slide, as a near-perfect player does.

import type { CarState } from './car';
import type { CarPhysics } from './carStats';
import { sampleLane, type Lane } from './lane';
import {
  cornerLoad,
  crestFactor,
  effectiveGrip,
  longitudinalAcceleration,
  rampThrottle,
  updateSlip,
} from './physics';
import { AI_EXPERT_LOOKAHEAD, SIM_STEP } from './tuning';

const LOOKAHEAD_STEPS = Math.ceil(AI_EXPERT_LOOKAHEAD / SIM_STEP);

/**
 * True when holding the throttle for one more step is safe.
 * `slipShare` is the share of the slip limit the expert lets itself use, 0 to 1.
 */
export function expertWantsThrottle(
  car: CarState,
  lane: Lane,
  physics: CarPhysics,
  slipShare: number,
): boolean {
  const slipAllowed = physics.slipLimit * slipShare;
  let speed = car.speed;
  let throttle = car.throttle;
  let slip = car.slip;
  let distance = car.distance;
  for (let step = 0; step < LOOKAHEAD_STEPS; step++) {
    throttle = rampThrottle(throttle, step === 0, SIM_STEP);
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
