// The four drivers of a cup: the player and three rivals drawn from the name
// list, each with a car of the cup's class, a build that moves its stats a
// little from the class pace car, a paint, a race number and a skill of 1 to
// 5 stars. Everything comes from the cup's seed, so a field can be rebuilt
// exactly.

import type { Personality } from '../ai';
import { findClass, paceCarFor, type CarClassId } from '../carClass';
import { carPhysics, type CarDefinition, type CarPaint, type CarStats } from '../carStats';
import { createRng, deriveSeed, type Rng } from '../rng';
import type { TrackDefinition } from '../track';
import { STAT_MAX, STAT_MIN } from '../tuning';
import { CUP_CONFIG, type CupConfig, type RivalBuild } from './cups';

/** Paint colours rivals are given (the garage palette's brighter ones). */
const RIVAL_COLORS = [
  '#ff4d4d',
  '#ff8c42',
  '#ffd23f',
  '#7bd389',
  '#2a9d8f',
  '#3a7bff',
  '#9b6bff',
  '#ff7eb6',
  '#f4f1ea',
  '#9aa3ad',
];
/** Colors closer than this look alike from afar, so no rival gets one so close to the player's. */
const ALIKE_COLORS = 100;
/** Race numbers rivals are given, 2 to 99 (the player keeps their own). */
const LOWEST_NUMBER = 2;
const HIGHEST_NUMBER = 99;
/** Random stream for drawing the field. */
const FIELD_STREAM = 50;

export interface CupDriver {
  name: string;
  nickname: string | null;
  isPlayer: boolean;
  /** The car as entered: the player's own, or a rival's look with its build on the class pace car. */
  car: CarDefinition;
  paint: CarPaint;
  /** The rival's build, or null for the player. */
  build: RivalBuild | null;
  /** Rival skill, 1 to 5 stars; 0 for the player. */
  stars: number;
  /** How a rival takes corners; not used for the player. */
  personality: Personality;
}

export interface PlayerEntry {
  car: CarDefinition;
  paint: CarPaint;
}

const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

/** Shuffles a copy of the list. */
function shuffled<T>(rng: Rng, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** How far apart two #rrggbb colors are, 0 to about 440. */
function colorDistance(one: string, two: string): number {
  const channel = (color: string, i: number) => parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
  return Math.hypot(...[0, 1, 2].map((i) => channel(one, i) - channel(two, i)));
}

const clampStat = (value: number) => Math.min(STAT_MAX, Math.max(STAT_MIN, value));

/** The pace car's stats with the build's changes. */
export function buildStats(pace: CarStats, build: RivalBuild): CarStats {
  return {
    speed: clampStat(pace.speed + (build.tweak.speed ?? 0)),
    acceleration: clampStat(pace.acceleration + (build.tweak.acceleration ?? 0)),
    handling: clampStat(pace.handling + (build.tweak.handling ?? 0)),
  };
}

/** A rival's car for one track: their look, with their build on the class's pace car there. */
export function rivalCarOn(driver: CupDriver, classId: CarClassId, trackId: string): CarDefinition {
  if (driver.isPlayer || !driver.build) return driver.car;
  const stats = buildStats(paceCarFor(findClass(classId), trackId), driver.build);
  return { ...driver.car, stats, physics: carPhysics(stats), defaultPaint: driver.paint };
}

/** The rival's base skill on a track, from their stars and the track's cup skill range. */
export function rivalSkill(
  driver: CupDriver,
  track: TrackDefinition,
  config: CupConfig = CUP_CONFIG,
): number {
  if (track.kind !== 'path') return 0.9;
  const { low, high } = track.data.cupSkill;
  const share = config.starSkill[Math.max(1, driver.stars) - 1];
  return low + (high - low) * share;
}

/**
 * Draws the field: the player first, then the rivals from best to weakest.
 * `looks` are the cars rivals may drive (their model and name); `classId` is
 * the cup level's class, which sets every rival's pace.
 */
export function createField(
  seed: number,
  classId: CarClassId,
  player: PlayerEntry,
  looks: readonly CarDefinition[],
  config: CupConfig = CUP_CONFIG,
): CupDriver[] {
  const rng = createRng(deriveSeed(seed, FIELD_STREAM));
  const names = shuffled(rng, config.rivals);
  const colors = shuffled(rng, RIVAL_COLORS).filter(
    (color) => colorDistance(color, player.paint.body) > ALIKE_COLORS,
  );
  const pace = findClass(classId).paceCar;
  const usedNumbers = new Set([player.paint.number]);
  const you: CupDriver = {
    name: 'You',
    nickname: null,
    isPlayer: true,
    car: player.car,
    paint: player.paint,
    build: null,
    stars: 0,
    personality: 'balanced',
  };
  const rivals = config.rivalStars.map((stars, i): CupDriver => {
    const look = pick(rng, looks);
    const build = pick(rng, config.builds);
    let number = LOWEST_NUMBER + Math.floor(rng() * (HIGHEST_NUMBER - LOWEST_NUMBER + 1));
    while (usedNumbers.has(number)) number = number === HIGHEST_NUMBER ? LOWEST_NUMBER : number + 1;
    usedNumbers.add(number);
    const paint: CarPaint = { body: colors[i], accent: look.defaultPaint.accent, number };
    const stats = buildStats(pace, build);
    return {
      ...names[i],
      isPlayer: false,
      car: { ...look, stats, physics: carPhysics(stats), defaultPaint: paint },
      paint,
      build,
      stars,
      personality: names[i].personality,
    };
  });
  return [you, ...rivals];
}
