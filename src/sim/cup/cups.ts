// The cups, read from data/cups.json: each cup's three tracks and what opens
// it, the laps per race, the points a race pays by place, the coins the cup
// pays by place, the rival names, how good the three rivals are and the
// builds their cars can have. Checked on load.

import { PERSONALITIES, type Personality } from '../ai';
import cupsJson from '../../../data/cups.json';
import type { CarClassId } from '../carClass';
import type { CarStats } from '../carStats';
import { RACE_TRACKS } from '../tracks';

/** Drivers in a cup, and so finishing places. */
export const FIELD_SIZE = 4;
/** Races in a cup, one on each of its tracks. */
export const CUP_RACES = 3;
/** Highest skill rating a rival can have, stars. */
export const MAX_STARS = 5;

export interface CupDefinition {
  id: string;
  name: string;
  tagline: string;
  /** Track ids, in racing order. */
  tracks: readonly [string, string, string];
  /** The cup whose class B win opens this one, or null if it is open from the start. */
  opensAfter: string | null;
}

export interface RivalName {
  name: string;
  nickname: string | null;
  /** How they take corners (ai.ts); balanced when left out of the JSON. */
  personality: Personality;
}

/** A rival car's setup: stats moved from its class's pace car. */
export interface RivalBuild {
  name: string;
  tweak: Partial<CarStats>;
}

export interface CupConfig {
  cups: readonly CupDefinition[];
  /** Laps in every cup race. */
  laps: number;
  /** Points each race pays for 1st to 4th. */
  points: readonly number[];
  /** Coins the cup pays for 1st to 4th overall, before the class scale. */
  coins: readonly number[];
  /** Coins multiplier per class. */
  classCoinScale: Record<CarClassId, number>;
  /** Skill stars of the three rivals, best first. */
  rivalStars: readonly number[];
  /**
   * Per star count (1 to MAX_STARS), where the rival's skill sits in the
   * track's cupSkill range: 0 is its low end, 1 its high end, above 1 past it.
   */
  starSkill: readonly number[];
  rivals: readonly RivalName[];
  builds: readonly RivalBuild[];
}

const fail = (problem: string): never => {
  throw new Error(`cups.json: ${problem}`);
};

function numbers(value: unknown, field: string, length: number): number[] {
  if (
    !Array.isArray(value) ||
    value.length !== length ||
    !value.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)
  ) {
    fail(`${field} must be ${length} numbers of at least 0`);
  }
  return value as number[];
}

/** Checks the JSON and returns it typed. Throws "cups.json: ..." on any problem. */
export function parseCupConfig(json: unknown): CupConfig {
  const root = (json ?? {}) as Record<string, unknown>;
  if (!Array.isArray(root.cups) || root.cups.length === 0) fail('cups must be a list');
  const cups = (root.cups as Record<string, unknown>[]).map((raw, i): CupDefinition => {
    const { id, name, tagline, tracks, opensAfter } = raw;
    if (typeof id !== 'string' || typeof name !== 'string' || typeof tagline !== 'string') {
      fail(`cups[${i}] needs id, name and tagline`);
    }
    if (
      !Array.isArray(tracks) ||
      tracks.length !== CUP_RACES ||
      !tracks.every((t) => RACE_TRACKS.some((track) => track.id === t))
    ) {
      fail(`cups[${i}].tracks must be ${CUP_RACES} race track ids`);
    }
    if (opensAfter !== null && typeof opensAfter !== 'string') {
      fail(`cups[${i}].opensAfter must be a cup id or null`);
    }
    return {
      id: id as string,
      name: name as string,
      tagline: tagline as string,
      tracks: tracks as [string, string, string],
      opensAfter: opensAfter as string | null,
    };
  });
  for (const cup of cups) {
    if (cup.opensAfter !== null && !cups.some((c) => c.id === cup.opensAfter)) {
      fail(`${cup.id}.opensAfter names no cup`);
    }
  }
  const laps = root.laps;
  if (typeof laps !== 'number' || !Number.isInteger(laps) || laps < 1)
    fail('laps must be 1 or more');
  const scale = (root.classCoinScale ?? {}) as Record<string, unknown>;
  const classCoinScale = {
    B: numbers([scale.B], 'classCoinScale.B', 1)[0],
    A: numbers([scale.A], 'classCoinScale.A', 1)[0],
    S: numbers([scale.S], 'classCoinScale.S', 1)[0],
  };
  const rivalStars = numbers(root.rivalStars, 'rivalStars', FIELD_SIZE - 1);
  if (!rivalStars.every((s) => Number.isInteger(s) && s >= 1 && s <= MAX_STARS)) {
    fail(`rivalStars must be whole numbers from 1 to ${MAX_STARS}`);
  }
  if (!Array.isArray(root.rivals) || root.rivals.length < FIELD_SIZE - 1) {
    fail(`rivals needs at least ${FIELD_SIZE - 1} names`);
  }
  const rivals = (root.rivals as Record<string, unknown>[]).map((raw, i): RivalName => {
    if (typeof raw.name !== 'string') fail(`rivals[${i}].name must be text`);
    const nickname = raw.nickname;
    if (nickname !== undefined && typeof nickname !== 'string') {
      fail(`rivals[${i}].nickname must be text`);
    }
    const personality = raw.personality ?? 'balanced';
    if (!PERSONALITIES.includes(personality as Personality)) {
      fail(`rivals[${i}].personality must be one of ${PERSONALITIES.join(', ')}`);
    }
    return {
      name: raw.name as string,
      nickname: (nickname as string | undefined) ?? null,
      personality: personality as Personality,
    };
  });
  if (!Array.isArray(root.builds) || root.builds.length === 0) fail('builds must be a list');
  const builds = (root.builds as Record<string, unknown>[]).map((raw, i): RivalBuild => {
    if (typeof raw.name !== 'string') fail(`builds[${i}].name must be text`);
    const tweak = (raw.tweak ?? {}) as Record<string, unknown>;
    for (const [key, value] of Object.entries(tweak)) {
      if (!['speed', 'acceleration', 'handling'].includes(key) || typeof value !== 'number') {
        fail(`builds[${i}].tweak.${key} must be a stat change`);
      }
    }
    return { name: raw.name as string, tweak: tweak as Partial<CarStats> };
  });
  return {
    cups,
    laps: laps as number,
    points: numbers(root.points, 'points', FIELD_SIZE),
    coins: numbers(root.coins, 'coins', FIELD_SIZE),
    classCoinScale,
    rivalStars,
    starSkill: numbers(root.starSkill, 'starSkill', MAX_STARS),
    rivals,
    builds,
  };
}

export const CUP_CONFIG: CupConfig = parseCupConfig(cupsJson);
export const CUPS = CUP_CONFIG.cups;

export function findCup(id: string, config = CUP_CONFIG): CupDefinition {
  const cup = config.cups.find((c) => c.id === id);
  if (!cup) throw new Error(`Unknown cup "${id}"`);
  return cup;
}

/** Points one race pays for a finishing place (1 to 4). */
export function racePoints(place: number, config = CUP_CONFIG): number {
  return config.points[place - 1] ?? 0;
}

/** Coins the cup pays for a place overall (1 to 4) in a class, in steps of 10. */
export function cupCoins(place: number, classId: CarClassId, config = CUP_CONFIG): number {
  const coins = (config.coins[place - 1] ?? 0) * config.classCoinScale[classId];
  return Math.round(coins / 10) * 10;
}
