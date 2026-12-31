// The expert rival, for the hardest difficulty. Before each step it imagines
// holding the throttle for that step and then lifting, using the same physics
// as the race. It keeps the throttle on only if that never lets the slide
// build past its chosen share of the car's slip limit: it drives right on the
// edge of a slide, as a near-perfect player does.

import type { CarState } from './car';
import type { CarPhysics } from './carStats';
import { staysOn } from './fallRisk';
import type { Lane } from './lane';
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
  return staysOn(car, lane, physics, slipShare, 1, LOOKAHEAD_STEPS);
}
