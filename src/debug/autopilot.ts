// Drives the player's car for testing: taps to start the lights, waits for
// green, then drives like the expert rival. It only decides the throttle, the
// same input a person gives, so the race stays a fair, repeatable one.

import { expertWantsThrottle } from '../sim/expertDriver';
import type { Race } from '../sim/race';

/** Share of the slip limit it uses: quick enough to beat most rivals, and never off. */
const AUTOPILOT_SLIP = 0.6;

/** The parts of a race the autopilot reads. */
export type AutopilotView = Pick<Race, 'lights' | 'player' | 'track'>;

export function autopilotThrottle(race: AutopilotView): boolean {
  if (race.lights && race.lights.phase !== 'green') return race.lights.phase === 'grid';
  const { player, track } = race;
  return expertWantsThrottle(
    player,
    track.lanes[player.laneIndex],
    player.definition.physics,
    AUTOPILOT_SLIP,
  );
}
