// One race: the track, the player's car (lane 0), the rival's car (lane 1),
// the rival driver and the timing. `step()` advances everything by one fixed
// step and returns what happened as events; the HUD, audio and effects react
// to those events. The only input is whether the player's throttle is held.

import { aiWantsThrottle, createRivalDriver, rollRivalSkill, type RivalDriver } from './ai';
import { createCar, type CarId, type CarState } from './car';
import { demoTrack, type TrackDefinition } from './demoTrack';
import { placeInSlot, stepCar } from './physics';
import { sampleLane } from './lane';
import { createRng, deriveSeed, type Rng } from './rng';
import { buildTrack, type Track } from './track';
import {
  advanceClock,
  completeLap,
  countDeslot,
  createTiming,
  startClock,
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
  /** Defaults to the demo track. */
  track?: TrackDefinition;
}

export interface RaceInput {
  /** Whether the player is holding the throttle during this step. */
  playerThrottle: boolean;
}

export type RaceEvent =
  | { type: 'raceStart' }
  | { type: 'deslot'; car: CarId; x: number; y: number; z: number }
  | { type: 'respawn'; car: CarId }
  | { type: 'lapComplete'; car: CarId; lap: number; lapTime: number; isNewBest: boolean }
  | { type: 'newBest'; car: CarId; lap: number; lapTime: number };

export interface Race {
  readonly seed: number;
  readonly track: Track;
  readonly player: CarState;
  readonly rival: CarState;
  readonly rivalDriver: RivalDriver;
  readonly timing: Timing;
  /** Advances the race by one SIM_STEP. */
  step(input: RaceInput): RaceEvent[];
}

export function createRace({ seed, track: definition = demoTrack }: RaceOptions): Race {
  const track = buildTrack(definition);
  const player = createCar('player', PLAYER_LANE);
  const rival = createCar('rival', RIVAL_LANE);
  const rivalDriver = createRivalDriver(
    track.lanes[RIVAL_LANE],
    createRng(deriveSeed(seed, RNG_STREAM.rivalSkill)),
  );
  const crashRngs: Record<CarId, Rng> = {
    player: createRng(deriveSeed(seed, RNG_STREAM.playerCrash)),
    rival: createRng(deriveSeed(seed, RNG_STREAM.rivalCrash)),
  };
  const timing = createTiming();

  // Put both cars on the grid so they have a position before the first step.
  for (const car of [player, rival]) {
    placeInSlot(car, sampleLane(track.lanes[car.laneIndex], car.distance), 0);
  }

  function stepOneCar(car: CarState, throttleHeld: boolean, events: RaceEvent[]): void {
    const lane = track.lanes[car.laneIndex];
    for (const happened of stepCar(
      car,
      lane,
      throttleHeld,
      SIM_STEP,
      timing.started,
      crashRngs[car.id],
    )) {
      if (happened === 'lap') {
        const { lapTime, isNewBest } = completeLap(timing, car.id);
        events.push({ type: 'lapComplete', car: car.id, lap: car.laps, lapTime, isNewBest });
        if (isNewBest) events.push({ type: 'newBest', car: car.id, lap: car.laps, lapTime });
        if (car.id === 'rival') rollRivalSkill(rivalDriver);
      } else if (happened === 'deslot') {
        countDeslot(timing, car.id);
        const { x, y, z } = car.position;
        events.push({ type: 'deslot', car: car.id, x, y, z });
      } else {
        events.push({ type: 'respawn', car: car.id });
      }
    }
  }

  function step(input: RaceInput): RaceEvent[] {
    const events: RaceEvent[] = [];
    if (!timing.started && input.playerThrottle) {
      startClock(timing);
      events.push({ type: 'raceStart' });
    }
    const rivalThrottle = aiWantsThrottle(
      rival,
      track.lanes[RIVAL_LANE],
      rivalDriver.profile,
      rivalDriver.skill,
    );
    stepOneCar(player, input.playerThrottle, events);
    stepOneCar(rival, rivalThrottle, events);
    advanceClock(timing, SIM_STEP);
    return events;
  }

  return { seed, track, player, rival, rivalDriver, timing, step };
}
