// The driving values every car shares, as the physics reads them on each step.
// They start as the constants in tuning.ts and stay that way in the real game;
// only the driving physics debug menu changes them, to try out another feel.
// Every car in a race drives by the same values, so a race stays repeatable.

import {
  LIFT_OFF_BRAKING,
  LIFT_OFF_BRAKING_PER_SPEED,
  SLIDE_DRAG,
  SLIP_GROWTH_RATE,
  SLIP_HEAL_RATE,
  SLIP_SETTLE_RATE,
  TAIL_OUT_EASE_RATE,
  TAIL_OUT_MAX_FROM_LOAD,
  TAIL_OUT_PER_SLIP,
  THROTTLE_FALL_RATE,
  THROTTLE_RISE_RATE,
} from './tuning';

/** The scales multiply what each car's stats give; the rest replace the constant of the same name in tuning.ts. */
export interface DrivingValues {
  /** × every car's grip (GRIP_BASE and GRIP_PER_POINT). */
  gripScale: number;
  /** × every car's slip limit (SLIP_LIMIT_BASE and SLIP_LIMIT_PER_POINT). */
  slipLimitScale: number;
  /** × every car's top speed (TOP_SPEED_BASE and TOP_SPEED_PER_POINT). */
  topSpeedScale: number;
  /** × every car's acceleration (LAUNCH_ACCELERATION_BASE and LAUNCH_ACCELERATION_PER_POINT). */
  accelerationScale: number;
  slipGrowthRate: number;
  slipSettleRate: number;
  slipHealRate: number;
  slideDrag: number;
  liftOffBraking: number;
  liftOffBrakingPerSpeed: number;
  throttleRiseRate: number;
  throttleFallRate: number;
  tailOutMaxFromLoad: number;
  tailOutPerSlip: number;
  tailOutEaseRate: number;
}

/** The real game's values. */
export const GAME_DRIVING: Readonly<DrivingValues> = {
  gripScale: 1,
  slipLimitScale: 1,
  topSpeedScale: 1,
  accelerationScale: 1,
  slipGrowthRate: SLIP_GROWTH_RATE,
  slipSettleRate: SLIP_SETTLE_RATE,
  slipHealRate: SLIP_HEAL_RATE,
  slideDrag: SLIDE_DRAG,
  liftOffBraking: LIFT_OFF_BRAKING,
  liftOffBrakingPerSpeed: LIFT_OFF_BRAKING_PER_SPEED,
  throttleRiseRate: THROTTLE_RISE_RATE,
  throttleFallRate: THROTTLE_FALL_RATE,
  tailOutMaxFromLoad: TAIL_OUT_MAX_FROM_LOAD,
  tailOutPerSlip: TAIL_OUT_PER_SLIP,
  tailOutEaseRate: TAIL_OUT_EASE_RATE,
};

const KEYS = Object.keys(GAME_DRIVING) as (keyof DrivingValues)[];
const current: DrivingValues = { ...GAME_DRIVING };

/** The values in use now. Read them where they are needed; don't keep a copy. */
export const driving: Readonly<DrivingValues> = current;

/** Uses these values from the next step on; any left out go back to the game's own. */
export function setDriving(values: Partial<DrivingValues>): void {
  for (const key of KEYS) current[key] = values[key] ?? GAME_DRIVING[key];
}

/** True while any value differs from the real game's. */
export function isCustomDriving(): boolean {
  return KEYS.some((key) => current[key] !== GAME_DRIVING[key]);
}
