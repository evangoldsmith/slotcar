// One run through a cup: the four drivers, the finishing order of each race
// so far, and the points table they add up to. Most points wins; drivers level
// on points are placed by who finished higher in the latest race. Also works
// out what the player needs from the last race.

import type { CarClassId } from '../carClass';
import type { CarDefinition } from '../carStats';
import { CUP_CONFIG, FIELD_SIZE, racePoints, type CupConfig, type CupDefinition } from './cups';
import { createField, type CupDriver, type PlayerEntry } from './field';

/** The player's index in `CupRun.drivers`. */
export const PLAYER = 0;

export interface CupRun {
  cupId: string;
  classId: CarClassId;
  tracks: readonly string[];
  laps: number;
  /** The player first, then the rivals from best to weakest; the index is the driver's id and lane. */
  drivers: readonly CupDriver[];
  /** Each finished race's order: driver indexes from first to last. */
  results: readonly (readonly number[])[];
  /** Points for 1st to 4th in a race. */
  points: readonly number[];
}

export interface Standing {
  driver: number;
  /** 1 to 4. */
  place: number;
  total: number;
  /** Points from each race run so far. */
  perRace: readonly number[];
}

export function createCupRun(
  cup: CupDefinition,
  classId: CarClassId,
  seed: number,
  player: PlayerEntry,
  looks: readonly CarDefinition[],
  config: CupConfig = CUP_CONFIG,
): CupRun {
  return {
    cupId: cup.id,
    classId,
    tracks: cup.tracks,
    laps: config.laps,
    drivers: createField(seed, classId, player, looks, config),
    results: [],
    points: Array.from({ length: FIELD_SIZE }, (_, i) => racePoints(i + 1, config)),
  };
}

/** The run with one more race in the books. `order` is driver indexes from first to last. */
export function withResult(run: CupRun, order: readonly number[]): CupRun {
  if (isOver(run)) throw new Error('This cup has no races left');
  if ([...order].sort().join() !== run.drivers.map((_, i) => i).join()) {
    throw new Error('A cup race needs every driver placed once');
  }
  return { ...run, results: [...run.results, [...order]] };
}

export const isOver = (run: CupRun) => run.results.length >= run.tracks.length;

/** The driver's place (1 to 4) in a race. */
export const placeIn = (order: readonly number[], driver: number) => order.indexOf(driver) + 1;

/** The points table, first to last, after the first `races` races (default all so far). */
export function standings(run: CupRun, races = run.results.length): Standing[] {
  const results = run.results.slice(0, races);
  const latest = results[results.length - 1];
  return run.drivers
    .map((_, driver) => {
      const perRace = results.map((order) => run.points[placeIn(order, driver) - 1]);
      return { driver, perRace, total: perRace.reduce((sum, p) => sum + p, 0) };
    })
    .sort(
      (a, b) =>
        b.total - a.total || (latest ? placeIn(latest, a.driver) - placeIn(latest, b.driver) : 0),
    )
    .map((row, i) => ({ ...row, place: i + 1 }));
}

export function standingOf(run: CupRun, driver: number, races?: number): Standing {
  const row = standings(run, races).find((s) => s.driver === driver);
  if (!row) throw new Error(`No driver ${driver} in this cup`);
  return row;
}

/** Every order the drivers can finish in. */
function orders(drivers: readonly number[]): number[][] {
  if (drivers.length <= 1) return [[...drivers]];
  return drivers.flatMap((first) =>
    orders(drivers.filter((d) => d !== first)).map((rest) => [first, ...rest]),
  );
}

export interface LastRaceStakes {
  /** The lowest place that wins the player the cup whatever the rivals do, or null if none does. */
  safePlace: number | null;
  /** The best place overall the player can still reach. */
  bestPossible: number;
}

/** What the last race can do for the player. Null unless exactly one race is left. */
export function lastRaceStakes(run: CupRun): LastRaceStakes | null {
  if (run.results.length !== run.tracks.length - 1) return null;
  let safePlace: number | null = FIELD_SIZE;
  let bestPossible = FIELD_SIZE;
  for (const order of orders(run.drivers.map((_, i) => i))) {
    const overall = standingOf(withResult(run, order), PLAYER).place;
    bestPossible = Math.min(bestPossible, overall);
    if (overall === 1 || safePlace === null) continue;
    // This finish did not win, so only a better one can be safe.
    const place = placeIn(order, PLAYER);
    if (place <= safePlace) safePlace = place > 1 ? place - 1 : null;
  }
  return { safePlace, bestPossible };
}
