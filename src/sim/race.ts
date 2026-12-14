// One race: the track, the player's car (lane 0), an optional rival car
// (lane 1) with its driver, and the timing. `step()` advances everything by
// one fixed step and returns what happened as events; the HUD, audio and
// effects react to those events. The only input is whether the player's
// throttle is held. Without a rival it is a solo session, like the test track.

import { aiWantsThrottle, createRivalDriver, rollRivalSkill, type RivalDriver } from './ai';
import { createCar, type CarState } from './car';
import type { CarDefinition } from './carStats';
import { placeInSlot, stepCar } from './physics';
import { laneSlopeAngle, sampleLane } from './lane';
import { createRng, deriveSeed, type Rng } from './rng';
import { buildTrack, type Track, type TrackDefinition } from './track';
import {
  advanceClock,
  completeLap,
  countDeslot,
  createTiming,
  startClock,
  type RacerId,
  type Timing,
} from './timing';
import { SIM_STEP } from './tuning';

export const PLAYER_LANE = 0;
export const RIVAL_LANE = 1;

/** Independent random streams, so one car's crashes never shift the other's rolls. */
const RNG_STREAM = { playerCrash: 0, rivalCrash: 1, rivalSkill: 2 } as const;

export interface RaceOptions {
  /** Seed for every random choice in the race. */
  seed: number;
  track: TrackDefinition;
  playerCar: CarDefinition;
  /** The rival's car, or null for a solo session. */
  rivalCar: CarDefinition | null;
}

export interface RaceInput {
  /** Whether the player is holding the throttle during this step. */
  playerThrottle: boolean;
}

export type RaceEvent =
  | { type: 'raceStart' }
  | { type: 'deslot'; car: RacerId; x: number; y: number; z: number }
  | { type: 'respawn'; car: RacerId }
  | { type: 'lapComplete'; car: RacerId; lap: number; lapTime: number; isNewBest: boolean }
  | { type: 'newBest'; car: RacerId; lap: number; lapTime: number };

export interface Race {
  readonly seed: number;
  readonly track: Track;
  readonly player: CarState;
  /** Null in a solo session. */
  readonly rival: CarState | null;
  readonly rivalDriver: RivalDriver | null;
  readonly timing: Timing;
  /** Advances the race by one SIM_STEP. */
  step(input: RaceInput): RaceEvent[];
}

export function createRace({ seed, track: definition, playerCar, rivalCar }: RaceOptions): Race {
  const track = buildTrack(definition);
  const player = createCar('player', playerCar, PLAYER_LANE);
  const rival = rivalCar ? createCar('rival', rivalCar, RIVAL_LANE) : null;
  const rivalDriver = rivalCar
    ? createRivalDriver(
        track.lanes[RIVAL_LANE],
        rivalCar.physics,
        createRng(deriveSeed(seed, RNG_STREAM.rivalSkill)),
      )
    : null;
  const crashRngs: Record<RacerId, Rng> = {
    player: createRng(deriveSeed(seed, RNG_STREAM.playerCrash)),
    rival: createRng(deriveSeed(seed, RNG_STREAM.rivalCrash)),
  };
  const timing = createTiming();
  const cars = rival ? [player, rival] : [player];

  // Put the cars on the grid so they have a position before the first step.
  for (const car of cars) {
    const lane = track.lanes[car.laneIndex];
    placeInSlot(car, sampleLane(lane, car.distance), 0, laneSlopeAngle(lane, car.distance));
  }

  function stepOneCar(
    car: CarState,
    id: RacerId,
    throttleHeld: boolean,
    events: RaceEvent[],
  ): void {
    const lane = track.lanes[car.laneIndex];
    for (const happened of stepCar(
      car,
      lane,
      throttleHeld,
      SIM_STEP,
      timing.started,
      crashRngs[id],
    )) {
      if (happened === 'lap') {
        const { lapTime, isNewBest } = completeLap(timing, id);
        events.push({ type: 'lapComplete', car: id, lap: car.laps, lapTime, isNewBest });
        if (isNewBest) events.push({ type: 'newBest', car: id, lap: car.laps, lapTime });
        if (id === 'rival' && rivalDriver) rollRivalSkill(rivalDriver);
      } else if (happened === 'deslot') {
        countDeslot(timing, id);
        const { x, y, z } = car.position;
        events.push({ type: 'deslot', car: id, x, y, z });
      } else {
        events.push({ type: 'respawn', car: id });
      }
    }
  }

  function step(input: RaceInput): RaceEvent[] {
    const events: RaceEvent[] = [];
    if (!timing.started && input.playerThrottle) {
      startClock(timing);
      events.push({ type: 'raceStart' });
    }
    const rivalThrottle =
      rival && rivalDriver
        ? aiWantsThrottle(rival, track.lanes[RIVAL_LANE], rivalDriver.profile, rivalDriver.skill)
        : false;
    stepOneCar(player, 'player', input.playerThrottle, events);
    if (rival) stepOneCar(rival, 'rival', rivalThrottle, events);
    advanceClock(timing, SIM_STEP);
    return events;
  }

  return { seed, track, player, rival, rivalDriver, timing, step };
}
