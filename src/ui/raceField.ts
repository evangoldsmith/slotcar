// What the HUD says about the other cars: the player's place, and the gap to
// the car just ahead and the car just behind.

import type { GroupRacer } from '../sim/groupRace';
import { gapBetween, runningOrder } from '../sim/groupRace';
import { gapToRival, playerPlace, type Standings } from '../sim/standings';

export interface NearbyRival {
  name: string;
  /** Body color, for the dot beside the name. */
  color: string;
  /** Seconds from the player to this car: negative when it is ahead. */
  gap: number | null;
}

export interface RaceField {
  /** Null until the first gap is known. */
  place: number | null;
  /** The car just ahead, then the car just behind. */
  rivals: readonly NearbyRival[];
}

type Named = Pick<NearbyRival, 'name' | 'color'>;

/** Seen from the player instead of from the rival, without turning 0 into -0. */
const flipped = (gap: number | null): number | null => (gap === null ? null : 0 - gap);

/** The field of a one-on-one race. */
export function duelField(standings: Standings, rival: Named): RaceField {
  // Once both have finished, the gap is the final margin, not the cool-down lap's.
  const mine = standings.player.finishTime;
  const theirs = standings.rival.finishTime;
  const gap = mine !== null && theirs !== null ? mine - theirs : gapToRival(standings);
  return { place: playerPlace(standings), rivals: [{ ...rival, gap: flipped(gap) }] };
}

/** The field of a four-car race for the driver in lane `mine`. `cars` is in lane order. */
export function groupField(
  racers: readonly GroupRacer[],
  mine: number,
  cars: readonly Named[],
): RaceField {
  const order = runningOrder(racers);
  const at = order.indexOf(mine);
  const started = racers.some((racer, lane) => lane !== mine && gapBetween(racer, racers[mine]));
  const nearby = [order[at - 1], order[at + 1]].filter((lane) => lane !== undefined);
  return {
    place: started ? at + 1 : null,
    rivals: nearby.map((lane) => ({
      ...cars[lane],
      gap: gapBetween(racers[lane], racers[mine]),
    })),
  };
}
