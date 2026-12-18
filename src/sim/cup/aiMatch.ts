// A cup race between two AI drivers, run to the finish with no one watching.
// It is an ordinary race (the same physics, lights aside) in which the
// "player" car is driven by a second rival driver instead of a person, so
// its laps are real laps on the round's track and compare fairly with the
// player's own when placings are tied on best lap.

import { createRivalDriver, rivalWantsThrottle, rollRivalSkill, type Personality } from '../ai';
import type { CarDefinition } from '../carStats';
import { createRace } from '../race';
import { createRng, deriveSeed } from '../rng';
import type { TrackDefinition } from '../track';
import { SIM_STEP } from '../tuning';

/** One side of an AI match. */
export interface AiEntrant {
  car: CarDefinition;
  /** Base skill, share of the safe speed the driver aims for. */
  skill: number;
  personality: Personality;
}

/** How one car's race went. */
export interface MatchSide {
  /** Race time at the finish, seconds. */
  raceTime: number;
  /** Fastest lap, seconds. */
  bestLap: number;
  deslots: number;
}

export interface AiMatchResult {
  /** 0 if the first entrant won, 1 if the second did. */
  winner: 0 | 1;
  sides: [MatchSide, MatchSide];
}

/** Longest a headless race may run before it is called, seconds of race time. */
const MAX_RACE_SECONDS = 900;
/** Stream for the first driver's skill rolls (the race uses streams 0 to 3). */
const FIRST_DRIVER_STREAM = 7;

/** Runs a race between two AI drivers; `first` starts in lane 1. Same seed, same result. */
export function runAiMatch(
  track: TrackDefinition,
  laps: number,
  first: AiEntrant,
  second: AiEntrant,
  seed: number,
): AiMatchResult {
  const race = createRace({
    seed,
    track,
    playerCar: first.car,
    rivalCar: second.car,
    start: 'firstPress',
    laps,
    rivalSkill: second.skill,
    rivalPersonality: second.personality,
  });
  const lane = race.track.lanes[race.player.laneIndex];
  const driver = createRivalDriver(
    lane,
    first.car.physics,
    createRng(deriveSeed(seed, FIRST_DRIVER_STREAM)),
    first.skill,
    first.personality,
  );
  const maxSteps = Math.ceil(MAX_RACE_SECONDS / SIM_STEP);
  for (let step = 0; step < maxSteps && !race.over; step++) {
    const throttle = rivalWantsThrottle(race.player, lane, driver);
    const events = race.step({ playerThrottle: throttle });
    for (const event of events) {
      if (event.type === 'lapComplete' && event.car === 'player') rollRivalSkill(driver);
    }
  }
  const side = (id: 'player' | 'rival'): MatchSide => ({
    raceTime: race.standings[id].finishTime ?? Infinity,
    bestLap: race.timing.cars[id].bestLap ?? Infinity,
    deslots: race.timing.cars[id].deslots,
  });
  const sides: [MatchSide, MatchSide] = [side('player'), side('rival')];
  return { winner: sides[0].raceTime <= sides[1].raceTime ? 0 : 1, sides };
}
