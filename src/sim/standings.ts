// Who is ahead and by how much. Each car's progress is split into evenly
// spaced points per lap; the time each point is reached gives the gap between
// the cars. Also tracks finish times (with any jump-start penalty), the
// finishing order and laps driven without a deslot.

import type { CarState } from './car';
import type { RacerId } from './timing';
import { GAP_SPLITS_PER_LAP } from './tuning';

export interface Standing {
  /** Race clock time each split point was reached, seconds. */
  splits: number[];
  /** Seconds added to this car's race time (jump start). */
  penalty: number;
  /** Race time at the finish including the penalty, or null while still racing. */
  finishTime: number | null;
  /** Completed laps without a deslot. */
  cleanLaps: number;
  /** Deslots so far in the current lap. */
  lapDeslots: number;
}

export type Standings = Record<RacerId, Standing>;

export function createStanding(): Standing {
  return { splits: [], penalty: 0, finishTime: null, cleanLaps: 0, lapDeslots: 0 };
}

export function createStandings(): Standings {
  return { player: createStanding(), rival: createStanding() };
}

/** Records any split points the car has passed. Call after every step. */
export function recordSplits(
  standing: Standing,
  car: CarState,
  laneLength: number,
  clock: number,
): void {
  const progress = car.laps + car.distance / laneLength;
  const reached = Math.floor(progress * GAP_SPLITS_PER_LAP);
  while (standing.splits.length < reached) standing.splits.push(clock);
}

export function recordDeslot(standing: Standing): void {
  standing.lapDeslots++;
}

export function recordLap(standing: Standing): void {
  if (standing.lapDeslots === 0) standing.cleanLaps++;
  standing.lapDeslots = 0;
}

/**
 * Seconds the player is behind the rival (negative when ahead), penalties
 * included, at the last split both have reached; null before the first.
 */
export function gapToRival(standings: Standings): number | null {
  const { player, rival } = standings;
  const shared = Math.min(player.splits.length, rival.splits.length);
  if (shared === 0) return null;
  const i = shared - 1;
  return player.splits[i] + player.penalty - (rival.splits[i] + rival.penalty);
}

/** Finished cars, fastest race time first. */
export function finishOrder(standings: Standings, racers: readonly RacerId[]): RacerId[] {
  return racers
    .filter((id) => standings[id].finishTime !== null)
    .sort((a, b) => (standings[a].finishTime ?? 0) - (standings[b].finishTime ?? 0));
}

/**
 * The player's place, 1 or 2: by finish time once either car has finished,
 * otherwise by the gap at the last shared split; null before the first split.
 */
export function playerPlace(standings: Standings): 1 | 2 | null {
  const mine = standings.player.finishTime;
  const theirs = standings.rival.finishTime;
  if (mine !== null || theirs !== null) {
    if (mine === null) return 2;
    if (theirs === null) return 1;
    return mine <= theirs ? 1 : 2;
  }
  const gap = gapToRival(standings);
  if (gap === null) return null;
  return gap <= 0 ? 1 : 2;
}
