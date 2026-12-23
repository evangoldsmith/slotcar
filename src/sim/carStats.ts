// Car definitions: what a car JSON file in data/cars/ contains, how it is
// checked, and how its 1–10 stats turn into the physics values the sim uses.

import { driving } from './driving';
import {
  GRIP_BASE,
  GRIP_PER_POINT,
  LAUNCH_ACCELERATION_BASE,
  LAUNCH_ACCELERATION_PER_POINT,
  SLIP_LIMIT_BASE,
  SLIP_LIMIT_PER_POINT,
  STAT_MAX,
  STAT_MIN,
  TAIL_OUT_ANCHOR_HANDLING,
  TAIL_OUT_SCALE_PER_POINT,
  TOP_SPEED_BASE,
  TOP_SPEED_PER_POINT,
} from './tuning';

/** Ratings from 1 to 10, as shown in the garage. */
export interface CarStats {
  speed: number;
  acceleration: number;
  handling: number;
}

/** The per-car values the physics reads. Everything else is shared by all cars. */
export interface CarPhysics {
  /** units/s */
  topSpeed: number;
  /** units/s² */
  launchAcceleration: number;
  /** Lateral acceleration held before sliding, units/s². */
  grip: number;
  /** Slip above which the car deslots, slip units. */
  slipLimit: number;
  /** Multiplier on the visual tail-out angle. */
  tailOutScale: number;
}

/**
 * How a car is unlocked: the starter is owned from the start, the others are
 * bought for coins once their class is open (see carClass.ts).
 */
export type CarUnlock = { type: 'starter' } | { type: 'buy'; coins: number };

/** A car's paint as stored in JSON: CSS hex colors and a race number from 1 to 99. */
export interface CarPaint {
  body: string;
  accent: string;
  number: number;
}

/**
 * The parts fitted to a car: a part id per slot id (see parts.ts). A slot
 * left out has its stock part.
 */
export type Build = Readonly<Record<string, string>>;

/** Which code-built model draws the car. */
export type CarModelId =
  | 'civic'
  | 'miata'
  | 'm3'
  | 'skyline'
  | '911'
  | 'f40'
  | 'ae86'
  | 'mustang'
  | 'supra'
  | 'countach'
  | 'bus'
  | 'demo';

export interface CarDefinition {
  id: string;
  name: string;
  /** Short label for tight spaces like the HUD. */
  shortName: string;
  model: CarModelId;
  /** Shown in the garage. The demo car is kept only as the demo race's rival. */
  inGarage: boolean;
  stats: CarStats;
  unlock: CarUnlock;
  defaultPaint: CarPaint;
  /** Derived from `stats`. */
  physics: CarPhysics;
  /** The parts fitted, if any (see parts.ts). `stats` and `physics` already include them. */
  build?: Build;
}

export function carPhysics(stats: CarStats): CarPhysics {
  return {
    topSpeed: (TOP_SPEED_BASE + TOP_SPEED_PER_POINT * stats.speed) * driving.topSpeedScale,
    launchAcceleration:
      (LAUNCH_ACCELERATION_BASE + LAUNCH_ACCELERATION_PER_POINT * stats.acceleration) *
      driving.accelerationScale,
    grip: (GRIP_BASE + GRIP_PER_POINT * stats.handling) * driving.gripScale,
    slipLimit: (SLIP_LIMIT_BASE + SLIP_LIMIT_PER_POINT * stats.handling) * driving.slipLimitScale,
    tailOutScale: 1 + TAIL_OUT_SCALE_PER_POINT * (TAIL_OUT_ANCHOR_HANDLING - stats.handling),
  };
}

/** A copy of the car with its own physics, worked out from the driving values in use now (see driving.ts). */
export function withCurrentPhysics(car: CarDefinition): CarDefinition {
  return { ...car, physics: carPhysics(car.stats) };
}

/** Works a copy's physics out again in place, so a car already racing drives by the new values. */
export function refreshPhysics(copy: CarDefinition): void {
  Object.assign(copy.physics, carPhysics(copy.stats));
}

const MODEL_IDS: readonly CarModelId[] = [
  'civic',
  'miata',
  'm3',
  'skyline',
  '911',
  'f40',
  'ae86',
  'mustang',
  'supra',
  'countach',
  'bus',
  'demo',
];
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const MIN_RACE_NUMBER = 1;
const MAX_RACE_NUMBER = 99;

export function isValidRaceNumber(n: number): boolean {
  return Number.isInteger(n) && n >= MIN_RACE_NUMBER && n <= MAX_RACE_NUMBER;
}

export function isValidColor(color: string): boolean {
  return HEX_COLOR.test(color);
}

/** Checks one parsed car JSON file and adds its physics. Throws with the file's id on any problem. */
export function parseCarDefinition(json: unknown): CarDefinition {
  const fail = (message: string): never => {
    const id = (json as { id?: unknown } | null)?.id;
    throw new Error(`Car ${typeof id === 'string' ? `"${id}"` : '(no id)'}: ${message}`);
  };
  if (typeof json !== 'object' || json === null) fail('not an object');
  const raw = json as Record<string, unknown>;
  for (const key of ['id', 'name', 'shortName', 'model']) {
    if (typeof raw[key] !== 'string' || raw[key] === '') fail(`${key} must be a non-empty string`);
  }
  if (!MODEL_IDS.includes(raw.model as CarModelId)) fail(`unknown model "${String(raw.model)}"`);
  if (typeof raw.inGarage !== 'boolean') fail('inGarage must be true or false');

  const stats = raw.stats as Record<string, unknown> | undefined;
  for (const key of ['speed', 'acceleration', 'handling'] as const) {
    const value = stats?.[key];
    if (
      typeof value !== 'number' ||
      !Number.isInteger(value) ||
      value < STAT_MIN ||
      value > STAT_MAX
    ) {
      fail(`stats.${key} must be a whole number from ${STAT_MIN} to ${STAT_MAX}`);
    }
  }

  const unlock = raw.unlock as Record<string, unknown> | undefined;
  if (unlock?.type === 'buy') {
    if (typeof unlock.coins !== 'number' || unlock.coins <= 0) fail('a buy unlock needs coins');
  } else if (unlock?.type !== 'starter') {
    fail('unlock.type must be "starter" or "buy"');
  }

  const paint = raw.defaultPaint as Record<string, unknown> | undefined;
  if (typeof paint?.body !== 'string' || !isValidColor(paint.body))
    fail('defaultPaint.body must be #rrggbb');
  if (typeof paint?.accent !== 'string' || !isValidColor(paint.accent)) {
    fail('defaultPaint.accent must be #rrggbb');
  }
  if (typeof paint?.number !== 'number' || !isValidRaceNumber(paint.number)) {
    fail(
      `defaultPaint.number must be a whole number from ${MIN_RACE_NUMBER} to ${MAX_RACE_NUMBER}`,
    );
  }

  const definition = json as Omit<CarDefinition, 'physics'>;
  return { ...definition, physics: carPhysics(definition.stats) };
}
