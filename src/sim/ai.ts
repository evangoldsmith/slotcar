// The rival driver. It precomputes the fastest safe speed at every point of
// its lane (corners, crests and dips, with braking zones worked backwards from
// each one, helped or hindered by the slope), then holds
// the throttle whenever it is below that speed times its skill. It drives with
// exactly the same physics as the player, so it can deslot too.

import type { CarState } from './car';
import type { CarPhysics } from './carStats';
import { sampleLane, type Lane } from './lane';
import type { Rng } from './rng';
import {
  AI_CORNER_GRIP_SHARE,
  AI_CREST_SHARE,
  GRAVITY,
  AI_MIN_CURVATURE,
  AI_PROFILE_BRAKING_PASSES,
  AI_SKILL_MIN,
  AI_SKILL_RANGE,
  AI_START_SKILL,
  LIFT_OFF_BRAKING,
  LIFT_OFF_BRAKING_PER_SPEED,
  MAX_DIP_GRIP,
} from './tuning';

/** Target speed at each lane sample, units/s. */
export type SpeedProfile = Float64Array;

export function buildSpeedProfile(lane: Lane, physics: CarPhysics): SpeedProfile {
  const n = lane.count;
  const profile = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const curvature = Math.max(AI_MIN_CURVATURE, Math.abs(lane.curvature[i]));
    const vertical = lane.verticalCurvature[i];
    const grip = physics.grip * AI_CORNER_GRIP_SHARE;
    // Fastest speed that keeps corner load at AI_CORNER_GRIP_SHARE of the
    // limit, where grip itself is grip × (1 + v² kv / g), at most MAX_DIP_GRIP × grip:
    // v² k = grip (1 + v² kv / g)  gives  v² = grip / (k − grip kv / g).
    const denominator = curvature - (grip * vertical) / GRAVITY;
    let speed = denominator > 0 ? Math.sqrt(grip / denominator) : physics.topSpeed;
    speed = Math.min(speed, Math.sqrt((grip * MAX_DIP_GRIP) / curvature));
    // Over a crest, stay under the speed that would lift the car off the road.
    if (vertical < 0) speed = Math.min(speed, Math.sqrt((AI_CREST_SHARE * GRAVITY) / -vertical));
    profile[i] = Math.min(physics.topSpeed, speed);
  }
  // Work backwards: the speed at i can be no more than what lift-off braking
  // (plus gravity on a climb, minus it on a descent) can shed before i + 1.
  // Two passes carry braking zones across the start line.
  for (let pass = 0; pass < AI_PROFILE_BRAKING_PASSES; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const next = profile[(i + 1) % n];
      const braking =
        LIFT_OFF_BRAKING + LIFT_OFF_BRAKING_PER_SPEED * next + GRAVITY * lane.slope[i];
      profile[i] = Math.min(
        profile[i],
        Math.sqrt(Math.max(0, next * next + 2 * braking * lane.segmentLength[i])),
      );
    }
  }
  return profile;
}

/** True when the driver wants the throttle on: below its share of the profile speed here. */
export function aiWantsThrottle(
  car: CarState,
  lane: Lane,
  profile: SpeedProfile,
  skill: number,
): boolean {
  const here = sampleLane(lane, car.distance);
  return car.speed < profile[here.index] * skill;
}

/** Quick-race difficulty; each track sets a rival skill for each (aiSkill in its JSON). */
export type Difficulty = 'easy' | 'normal' | 'hard';

export interface RivalDriver {
  /** Share of the profile speed the rival aims for this lap. */
  skill: number;
  /** Middle of the range each lap's skill is rolled from, fraction. */
  readonly baseSkill: number;
  readonly profile: SpeedProfile;
  readonly rng: Rng;
}

export function createRivalDriver(
  lane: Lane,
  physics: CarPhysics,
  rng: Rng,
  baseSkill: number = AI_START_SKILL,
): RivalDriver {
  return { skill: baseSkill, baseSkill, profile: buildSpeedProfile(lane, physics), rng };
}

/** Re-rolls the rival's skill at the end of each of its laps. */
export function rollRivalSkill(driver: RivalDriver): void {
  // Rolled around the base skill; the default base gives AI_SKILL_MIN to MIN + RANGE.
  const lowest = AI_SKILL_MIN + (driver.baseSkill - AI_START_SKILL);
  driver.skill = lowest + driver.rng() * AI_SKILL_RANGE;
}
