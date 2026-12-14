// One race: the track, the player's car (lane 0), an optional rival car
// (lane 1) with its driver, and the timing. `step()` advances everything by
// one fixed step and returns what happened as events; the HUD, audio and
// effects react to those events. The only input is whether the player's
// throttle is held. Without a rival it is a solo session, like the test track.
// A race either starts on the first throttle press and runs forever (the
// demo and test drives) or starts from the lights and ends after a set
// number of laps.

import {
  aiWantsThrottle,
  buildSpeedProfile,
  createRivalDriver,
  rollRivalSkill,
  type RivalDriver,
  type SpeedProfile,
} from './ai';
import { createCar, type CarState } from './car';
import type { CarDefinition } from './carStats';
import { placeInSlot, stepCar } from './physics';
import { laneSlopeAngle, sampleLane } from './lane';
import { createRng, deriveSeed, type Rng } from './rng';
import {
  createStandings,
  finishOrder,
  recordDeslot,
  recordLap,
  recordSplits,
  type Standings,
} from './standings';
import { createStartLights, stepStartLights, type StartLights } from './startLights';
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
import { COOL_DOWN_SKILL, JUMP_START_PENALTY, SIM_STEP } from './tuning';

export const PLAYER_LANE = 0;
export const RIVAL_LANE = 1;

/** Independent random streams, so one car's crashes never shift the other's rolls. */
const RNG_STREAM = { playerCrash: 0, rivalCrash: 1, rivalSkill: 2, startLights: 3 } as const;

export interface RaceOptions {
  /** Seed for every random choice in the race. */
  seed: number;
  track: TrackDefinition;
  playerCar: CarDefinition;
  /** The rival's car, or null for a solo session. */
  rivalCar: CarDefinition | null;
  /** How the race starts: on the first throttle press (default) or from the start lights. */
  start?: 'firstPress' | 'lights';
  /** Laps to the finish, or null (default) for no finish. */
  laps?: number | null;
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
  | { type: 'newBest'; car: RacerId; lap: number; lapTime: number }
  | { type: 'startLight'; reds: number }
  | { type: 'jumpStart'; car: RacerId; penalty: number }
  | { type: 'finish'; car: RacerId; raceTime: number }
  | { type: 'raceOver'; order: RacerId[] };

export interface Race {
  readonly seed: number;
  readonly track: Track;
  readonly player: CarState;
  /** Null in a solo session. */
  readonly rival: CarState | null;
  readonly rivalDriver: RivalDriver | null;
  readonly timing: Timing;
  /** The start lights, or null when the race starts on the first press. */
  readonly lights: StartLights | null;
  /** Laps to the finish, or null for no finish. */
  readonly laps: number | null;
  readonly standings: Standings;
  /** True once every car has finished. */
  readonly over: boolean;
  /** Advances the race by one SIM_STEP. */
  step(input: RaceInput): RaceEvent[];
}

export function createRace({
  seed,
  track: definition,
  playerCar,
  rivalCar,
  start = 'firstPress',
  laps = null,
}: RaceOptions): Race {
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
  const racers: RacerId[] = rival ? ['player', 'rival'] : ['player'];
  const lights =
    start === 'lights'
      ? createStartLights(createRng(deriveSeed(seed, RNG_STREAM.startLights)))
      : null;
  const standings = createStandings();
  let over = false;
  /** Drives the player's car home after the finish; built when first needed. */
  let coolDownProfile: SpeedProfile | null = null;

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
        recordLap(standings[id]);
        events.push({ type: 'lapComplete', car: id, lap: car.laps, lapTime, isNewBest });
        if (isNewBest) events.push({ type: 'newBest', car: id, lap: car.laps, lapTime });
        if (id === 'rival' && rivalDriver) rollRivalSkill(rivalDriver);
        if (laps !== null && car.laps === laps) {
          const raceTime = timing.clock + standings[id].penalty;
          standings[id].finishTime = raceTime;
          events.push({ type: 'finish', car: id, raceTime });
        }
      } else if (happened === 'deslot') {
        countDeslot(timing, id);
        recordDeslot(standings[id]);
        const { x, y, z } = car.position;
        events.push({ type: 'deslot', car: id, x, y, z });
      } else {
        events.push({ type: 'respawn', car: id });
      }
    }
  }

  /** Starts the race on the first press, or runs the start lights. */
  function stepStart(throttleHeld: boolean, events: RaceEvent[]): void {
    if (timing.started) return;
    if (!lights) {
      if (throttleHeld) {
        startClock(timing);
        events.push({ type: 'raceStart' });
      }
      return;
    }
    for (const event of stepStartLights(lights, throttleHeld, SIM_STEP)) {
      if (event.type === 'startLight') events.push(event);
      else if (event.type === 'jumpStart') {
        standings.player.penalty += JUMP_START_PENALTY;
        events.push({ type: 'jumpStart', car: 'player', penalty: JUMP_START_PENALTY });
      } else {
        startClock(timing);
        events.push({ type: 'raceStart' });
      }
    }
  }

  /** The player's throttle, or the cool-down driver's once the player has finished. */
  function playerThrottleFor(held: boolean): boolean {
    if (standings.player.finishTime === null) return held;
    const lane = track.lanes[PLAYER_LANE];
    coolDownProfile ??= buildSpeedProfile(lane, playerCar.physics);
    return aiWantsThrottle(player, lane, coolDownProfile, COOL_DOWN_SKILL);
  }

  function step(input: RaceInput): RaceEvent[] {
    const events: RaceEvent[] = [];
    stepStart(input.playerThrottle, events);
    const rivalThrottle =
      rival && rivalDriver
        ? aiWantsThrottle(rival, track.lanes[RIVAL_LANE], rivalDriver.profile, rivalDriver.skill)
        : false;
    stepOneCar(player, 'player', playerThrottleFor(input.playerThrottle), events);
    if (rival) stepOneCar(rival, 'rival', rivalThrottle, events);
    advanceClock(timing, SIM_STEP);
    if (timing.started) {
      for (const car of cars) {
        const id: RacerId = car === player ? 'player' : 'rival';
        recordSplits(standings[id], car, track.lanes[car.laneIndex].length, timing.clock);
      }
    }
    if (!over && laps !== null && racers.every((id) => standings[id].finishTime !== null)) {
      over = true;
      events.push({ type: 'raceOver', order: finishOrder(standings, racers) });
    }
    return events;
  }

  return {
    seed,
    track,
    player,
    rival,
    rivalDriver,
    timing,
    lights,
    laps,
    standings,
    get over() {
      return over;
    },
    step,
  };
}
