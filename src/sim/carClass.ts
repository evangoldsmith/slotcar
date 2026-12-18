// Car rating and classes. A car's rating (100 to 999) comes from its pace:
// the ideal lap time its stats allow on each race track (both lanes, with
// hills and crests), averaged as laps per second and placed on a scale from
// an all-1s car (100) to an all-10s car (999). So the rating follows the
// physics, parts included: handling counts for more than top speed on
// twisty tracks. Only the rating tracks count, so new tracks never move a car's class. Ratings fall into classes (data/classes.json); each class
// has a pace car whose stats the AI rival drives with and whose pace scales
// the time-trial medal times; a track can swap in its own pace car per class.

import classesJson from '../../data/classes.json';
import { carPhysics, type CarDefinition, type CarStats } from './carStats';
import type { Lane } from './lane';
import { buildTrack } from './track';
import { idealLapTime } from './trackChecks';
import { RACE_TRACKS, RATING_TRACKS } from './tracks';
import { CLASS_MEDAL_STEP, RATING_CEILING, RATING_FLOOR, STAT_MAX, STAT_MIN } from './tuning';

export type CarClassId = 'B' | 'A' | 'S';
export const CLASS_IDS: readonly CarClassId[] = ['B', 'A', 'S'];

export interface CarClass {
  id: CarClassId;
  /** Highest rating in the class; null for the top class. */
  maxRating: number | null;
  /** The stats the class's rival drives with, and the pace its medal times are set for. */
  paceCar: CarStats;
}

/** Checks data/classes.json. Throws "Classes: ..." on any problem. */
export function parseCarClasses(json: unknown): readonly CarClass[] {
  const fail = (message: string): never => {
    throw new Error(`Classes: ${message}`);
  };
  const list = (json as { classes?: unknown } | null)?.classes;
  if (!Array.isArray(list) || list.length !== CLASS_IDS.length) {
    fail(`needs ${CLASS_IDS.length} classes`);
  }
  const classes = (list as unknown[]).map((entry, i): CarClass => {
    const raw = entry as Record<string, unknown>;
    if (raw.id !== CLASS_IDS[i]) fail(`class ${i + 1} must be ${CLASS_IDS[i]}`);
    const last = i === CLASS_IDS.length - 1;
    const max = raw.maxRating;
    if (last ? max !== null : typeof max !== 'number') {
      fail(`${CLASS_IDS[i]}.maxRating must be ${last ? 'null' : 'a number'}`);
    }
    const pace = raw.paceCar as Record<string, unknown> | undefined;
    for (const key of ['speed', 'acceleration', 'handling'] as const) {
      const value = pace?.[key];
      if (typeof value !== 'number' || value < STAT_MIN || value > STAT_MAX) {
        fail(`${CLASS_IDS[i]}.paceCar.${key} must be ${STAT_MIN} to ${STAT_MAX}`);
      }
    }
    return {
      id: CLASS_IDS[i],
      maxRating: max as number | null,
      paceCar: pace as unknown as CarStats,
    };
  });
  for (let i = 1; i < classes.length - 1; i++) {
    if ((classes[i].maxRating ?? 0) <= (classes[i - 1].maxRating ?? 0)) {
      fail('maxRating must rise from class to class');
    }
  }
  return classes;
}

export const CAR_CLASSES = parseCarClasses(classesJson);

/** Per track id, pace cars that replace a class's default one on that track. */
export type TrackPaceCars = Record<string, Partial<Record<CarClassId, CarStats>>>;

/**
 * Checks the optional `trackPaceCars` in data/classes.json. Keys starting
 * with "_" are notes and are skipped. Throws "Classes: ..." on any problem.
 */
export function parseTrackPaceCars(json: unknown): TrackPaceCars {
  const raw = (json as { trackPaceCars?: unknown } | null)?.trackPaceCars ?? {};
  if (typeof raw !== 'object' || raw === null) throw new Error('Classes: bad trackPaceCars');
  const out: TrackPaceCars = {};
  for (const [trackId, byClass] of Object.entries(raw)) {
    if (trackId.startsWith('_')) continue;
    if (!RACE_TRACKS.some((t) => t.id === trackId)) {
      throw new Error(`Classes: trackPaceCars has unknown track "${trackId}"`);
    }
    out[trackId] = {};
    for (const [classId, stats] of Object.entries(byClass as Record<string, unknown>)) {
      if (!CLASS_IDS.includes(classId as CarClassId)) {
        throw new Error(`Classes: trackPaceCars.${trackId} has unknown class "${classId}"`);
      }
      for (const key of ['speed', 'acceleration', 'handling'] as const) {
        const value = (stats as Record<string, unknown> | null)?.[key];
        if (typeof value !== 'number' || value < STAT_MIN || value > STAT_MAX) {
          throw new Error(
            `Classes: trackPaceCars.${trackId}.${classId}.${key} must be ${STAT_MIN} to ${STAT_MAX}`,
          );
        }
      }
      out[trackId][classId as CarClassId] = stats as CarStats;
    }
  }
  return out;
}

export const TRACK_PACE_CARS = parseTrackPaceCars(classesJson);

/** The class's pace car on this track: the track's own if it has one, else the class default. */
export function paceCarFor(
  carClass: CarClass,
  trackId: string,
  overrides = TRACK_PACE_CARS,
): CarStats {
  return overrides[trackId]?.[carClass.id] ?? carClass.paceCar;
}

/** Both lanes of each race track, built once on first use. */
let raceLanes: { trackId: string; lanes: readonly Lane[] }[] | null = null;
function lanesByTrack() {
  raceLanes ??= RACE_TRACKS.map((track) => ({ trackId: track.id, lanes: buildTrack(track).lanes }));
  return raceLanes;
}

/** Ideal lap with these stats on a track, averaged over its lanes, seconds. */
export function idealTrackLap(stats: CarStats, trackId: string): number {
  const entry = lanesByTrack().find((t) => t.trackId === trackId);
  if (!entry) throw new Error(`Not a race track: "${trackId}"`);
  const physics = carPhysics(stats);
  const laps = entry.lanes.map((lane) => idealLapTime(lane, physics, true));
  return laps.reduce((sum, lap) => sum + lap, 0) / laps.length;
}

/** Mean laps per second over the race tracks: higher is faster. */
function pace(stats: CarStats): number {
  const tracks = lanesByTrack().filter((t) => RATING_TRACKS.some((r) => r.id === t.trackId));
  return tracks.reduce((sum, t) => sum + 1 / idealTrackLap(stats, t.trackId), 0) / tracks.length;
}

const flat = (value: number): CarStats => ({ speed: value, acceleration: value, handling: value });
let scale: { floor: number; ceiling: number } | null = null;

/** The car's rating from its stats (fitted parts included), rating points. */
export function carRating(stats: CarStats): number {
  scale ??= { floor: pace(flat(STAT_MIN)), ceiling: pace(flat(STAT_MAX)) };
  const share = (pace(stats) - scale.floor) / (scale.ceiling - scale.floor);
  return Math.round(RATING_FLOOR + share * (RATING_CEILING - RATING_FLOOR));
}

/** The class a rating falls in. */
export function classForRating(rating: number): CarClass {
  return CAR_CLASSES.find((c) => c.maxRating === null || rating <= c.maxRating) as CarClass;
}

/** The car's class, from its stats as they are (parts included). */
export function classOf(car: CarDefinition): CarClass {
  return classForRating(carRating(car.stats));
}

export function findClass(id: CarClassId): CarClass {
  return CAR_CLASSES.find((c) => c.id === id) as CarClass;
}

/** The rival for a class on a track: `base` (its look and name) with the pace car's stats. */
export function classRival(
  base: CarDefinition,
  carClass: CarClass,
  trackId: string,
  overrides = TRACK_PACE_CARS,
): CarDefinition {
  const stats = { ...paceCarFor(carClass, trackId, overrides) };
  return { ...base, stats, physics: carPhysics(stats) };
}

/**
 * A track's medal times for a class. The times in the track's JSON are for
 * the first class; other classes scale them by how much faster their pace car
 * laps the track, rounded to CLASS_MEDAL_STEP.
 */
export function classMedalTimes<T extends Record<string, number>>(
  times: T,
  trackId: string,
  carClass: CarClass,
): T {
  const first = CAR_CLASSES[0];
  if (carClass.id === first.id) return times;
  const ratio =
    idealTrackLap(paceCarFor(carClass, trackId), trackId) /
    idealTrackLap(paceCarFor(first, trackId), trackId);
  const scaled = Object.entries(times).map(([key, time]) => [
    key,
    // toFixed drops the float noise the step multiply leaves (15.2, not 15.200000000000001).
    Number((Math.round((time * ratio) / CLASS_MEDAL_STEP) * CLASS_MEDAL_STEP).toFixed(3)),
  ]);
  return Object.fromEntries(scaled) as T;
}
