// The rival driver. It precomputes the fastest safe speed at every point of
// its lane (corners, crests and dips, with braking zones worked backwards from
// each one, helped or hindered by the slope), then holds
// the throttle whenever it is below that speed times its skill. It drives with
// exactly the same physics as the player, so it can deslot too.
//
// Each rival has a personality. A steady one plans every corner with grip to
// spare and never comes off. A balanced one drives the plain profile and, very
// now and then, pushes a corner past it. An aggressive one plans closer to the
// limit and pushes far more corners (each roll from its seeded rng): often
// that is just quicker, but at the top of the push range the slide builds past
// its slip limit and it flies.

import type { CarState } from './car';
import type { CarPhysics } from './carStats';
import { driving } from './driving';
import { sampleLane, type Lane } from './lane';
import { steadyLoadLimit } from './physics';
import type { Rng } from './rng';
import {
  AI_AGGRESSIVE_GRIP_SHARE,
  AI_CORNER_GRIP_SHARE,
  AI_CORNER_SPEED_SHARE,
  AI_MISTAKE_OVERSPEED,
  CATCH_UP_DEAD_ZONE,
  CATCH_UP_EASE,
  CATCH_UP_MAX_FASTER,
  CATCH_UP_MAX_SLOWER,
  CATCH_UP_PER_SECOND,
  CATCH_UP_SPEED_CAP,
  AI_AGGRESSIVE_PUSH_CHANCE,
  AI_BALANCED_PUSH_CHANCE,
  AI_PUSH_MIN,
  AI_PUSH_RANGE,
  AI_STEADY_GRIP_SHARE,
  AI_CREST_SHARE,
  GRAVITY,
  AI_MIN_CURVATURE,
  AI_PROFILE_BRAKING_PASSES,
  AI_SKILL_MIN,
  AI_SKILL_RANGE,
  AI_START_SKILL,
  MAX_DIP_GRIP,
} from './tuning';

/** Target speed at each lane sample, units/s. */
export type SpeedProfile = Float64Array;

/** How a rival takes corners; see the file comment. */
export type Personality = 'steady' | 'balanced' | 'aggressive';
export const PERSONALITIES: readonly Personality[] = ['steady', 'balanced', 'aggressive'];

const GRIP_SHARE: Record<Personality, number> = {
  steady: AI_STEADY_GRIP_SHARE,
  balanced: AI_CORNER_GRIP_SHARE,
  aggressive: AI_AGGRESSIVE_GRIP_SHARE,
};

/** Chance of pushing a corner, per personality. */
const PUSH_CHANCE: Record<Personality, number> = {
  steady: 0,
  balanced: AI_BALANCED_PUSH_CHANCE,
  aggressive: AI_AGGRESSIVE_PUSH_CHANCE,
};

/** `gripShare` is the share of grip planned for corners, default AI_CORNER_GRIP_SHARE. */
export function buildSpeedProfile(
  lane: Lane,
  physics: CarPhysics,
  gripShare = AI_CORNER_GRIP_SHARE,
): SpeedProfile {
  const n = lane.count;
  const profile = new Float64Array(n);
  // The most sideways pull it plans for, slides that hold steady included.
  const grip = physics.grip * steadyLoadLimit(physics) * gripShare;
  for (let i = 0; i < n; i++) {
    const curvature = Math.max(AI_MIN_CURVATURE, Math.abs(lane.curvature[i]));
    const vertical = lane.verticalCurvature[i];
    // Fastest speed that keeps corner load at gripShare of the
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
        driving.liftOffBraking + driving.liftOffBrakingPerSpeed * next + GRAVITY * lane.slope[i];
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
  readonly personality: Personality;
  readonly profile: SpeedProfile;
  /** Per lane sample, the corner it belongs to (braking zone included), or -1 on a straight. */
  readonly corners: Int32Array;
  /** The corner the rival is in now, or -1. */
  corner: number;
  /** Multiplier on the target speed for the current corner: 1, or more when pushing. */
  push: number;
  /** Catch-up multiplier on the rival's pace (cup races), 1 for none. */
  pace: number;
  /** Chance per corner of a mistake (easy rivals), 0 for none. */
  readonly mistakeChance: number;
  readonly rng: Rng;
}

/** Numbers the runs of corner samples along the lane; -1 where the profile is near top speed. */
function findCorners(profile: SpeedProfile, topSpeed: number): Int32Array {
  const corners = new Int32Array(profile.length).fill(-1);
  let id = -1;
  for (let i = 0; i < profile.length; i++) {
    if (profile[i] >= topSpeed * AI_CORNER_SPEED_SHARE) continue;
    if (i === 0 || corners[i - 1] === -1) id++;
    corners[i] = id;
  }
  return corners;
}

export function createRivalDriver(
  lane: Lane,
  physics: CarPhysics,
  rng: Rng,
  baseSkill: number = AI_START_SKILL,
  personality: Personality = 'balanced',
  mistakesPerLap = 0,
): RivalDriver {
  const profile = buildSpeedProfile(lane, physics, GRIP_SHARE[personality]);
  const corners = findCorners(profile, physics.topSpeed);
  const cornersPerLap = corners.reduce((most, corner) => Math.max(most, corner), -1) + 1;
  return {
    skill: baseSkill,
    baseSkill,
    personality,
    profile,
    corners,
    corner: -1,
    push: 1,
    pace: 1,
    // Spread over the lap's corners, so a twisty track brings no more mistakes than a fast one.
    mistakeChance: cornersPerLap > 0 ? mistakesPerLap / cornersPerLap : 0,
    rng,
  };
}

/**
 * Catch-up for cup races: eases the rival's pace toward a target set by the
 * gap (seconds the player is behind; negative when ahead). Within the dead
 * zone nothing changes; beyond it the rival slows to let a trailing player
 * back in, or quickens so a leading one can't run away, up to the limits.
 */
export function updateCatchUp(driver: RivalDriver, gap: number | null, dt: number): void {
  let target = 1;
  if (gap !== null && Math.abs(gap) > CATCH_UP_DEAD_ZONE) {
    const shift = (Math.abs(gap) - CATCH_UP_DEAD_ZONE) * CATCH_UP_PER_SECOND;
    target =
      gap > 0 ? 1 - Math.min(shift, CATCH_UP_MAX_SLOWER) : 1 + Math.min(shift, CATCH_UP_MAX_FASTER);
  }
  const step = CATCH_UP_EASE * dt;
  driver.pace += Math.max(-step, Math.min(step, target - driver.pace));
}

/**
 * The share of the profile speed the rival aims for: its skill times its
 * catch-up pace, where speeding up stops at CATCH_UP_SPEED_CAP (or its own
 * skill, if that is higher) so catch-up alone never sends it off.
 */
function paceShare(driver: RivalDriver): number {
  const share = driver.skill * driver.pace;
  if (driver.pace <= 1) return share;
  return Math.min(share, Math.max(driver.skill, CATCH_UP_SPEED_CAP));
}

/**
 * The share of the profile speed to aim for now: a push or mistake aims at
 * its own fixed share of the safe speed (catch-up does not stack on it);
 * otherwise the paced share.
 */
function targetShare(driver: RivalDriver): number {
  return driver.push > 1 ? driver.skill * driver.push : paceShare(driver);
}

/** Re-rolls the rival's skill at the end of each of its laps. */
export function rollRivalSkill(driver: RivalDriver): void {
  // Rolled around the base skill; the default base gives AI_SKILL_MIN to MIN + RANGE.
  const lowest = AI_SKILL_MIN + (driver.baseSkill - AI_START_SKILL);
  driver.skill = lowest + driver.rng() * AI_SKILL_RANGE;
}

/**
 * The rival's throttle for this step. On entering a corner a balanced or
 * aggressive rival rolls whether, and how hard, to push it; a steady one
 * never does. A rival with a mistake chance (easy) may instead overcook it.
 */
export function rivalWantsThrottle(car: CarState, lane: Lane, driver: RivalDriver): boolean {
  const index = sampleLane(lane, car.distance).index;
  const corner = driver.corners[index];
  // Once off, the push is spent: put back in the same corner, it takes it normally.
  if (car.mode === 'tumbling') driver.push = 1;
  if (corner !== driver.corner) {
    driver.corner = corner;
    driver.push = 1;
    // A mistake: the rival misses its braking point and arrives far too fast.
    if (corner !== -1 && driver.mistakeChance > 0 && driver.rng() < driver.mistakeChance) {
      driver.push = AI_MISTAKE_OVERSPEED / driver.skill;
      return car.speed < driver.profile[index] * targetShare(driver);
    }
    const chance = PUSH_CHANCE[driver.personality];
    if (corner !== -1 && chance > 0 && driver.rng() < chance) {
      // Aimed at a share of the full safe speed, so a push is a real risk at any skill.
      driver.push = Math.max(1, (1 + AI_PUSH_MIN + driver.rng() * AI_PUSH_RANGE) / driver.skill);
    }
  }
  return car.speed < driver.profile[index] * targetShare(driver);
}
