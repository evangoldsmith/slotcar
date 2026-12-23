// One race: the track, the player's car (lane 0 unless the player picks
// lane 1), an optional rival car in the other lane with its driver, and the
// timing. `step()` advances everything by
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
  rivalWantsThrottle,
  updateCatchUp,
  type Personality,
  type RivalDriver,
  type SpeedProfile,
} from './ai';
import { createCar, type CarState } from './car';
import type { CarDefinition } from './carStats';
import { barrierLine } from './barriers';
import { placeInSlot, stepCar } from './physics';
import { laneSlopeAngle, sampleLane } from './lane';
import { createRng, deriveSeed, type Rng } from './rng';
import {
  createStandings,
  finishOrder,
  gapToRival,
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
import { expertWantsThrottle } from './expertDriver';
import { COOL_DOWN_SKILL, JUMP_START_PENALTY, SIM_STEP } from './tuning';

/** The player's lane unless a race says otherwise; the rival takes the other one. */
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
  /** The player's lane, 0 (default) or 1; the rival takes the other. */
  playerLane?: number;
  /** True when a second person drives the rival's car (local multiplayer); false (default) for the AI. */
  rivalHuman?: boolean;
  /** The AI rival's base skill (share of its safe speed), default AI_START_SKILL. */
  rivalSkill?: number;
  /**
   * When set, the AI rival is the expert (expertDriver.ts) and this is the
   * share of its slip limit it lets itself use, 0 to 1; rivalSkill is ignored.
   */
  rivalExpertSlip?: number;
  /** How the AI rival takes corners (ai.ts), default balanced. */
  rivalPersonality?: Personality;
  /** Chance per corner that the AI rival overcooks it (ai.ts), default 0. */
  rivalMistakeChance?: number;
  /** True for cup races: the AI rival's pace follows the gap to the player (ai.ts updateCatchUp). */
  rivalCatchUp?: boolean;
}

export interface RaceInput {
  /** Whether the player is holding the throttle during this step. */
  playerThrottle: boolean;
  /** Whether the second player is holding the throttle (only read when the rival is human). */
  rivalThrottle?: boolean;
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
  rivalSkill,
  rivalExpertSlip,
  rivalPersonality = 'balanced',
  rivalMistakeChance = 0,
  rivalCatchUp = false,
  track: definition,
  playerCar,
  rivalCar,
  start = 'firstPress',
  laps = null,
  rivalHuman = false,
  playerLane = PLAYER_LANE,
}: RaceOptions): Race {
  const track = buildTrack(definition);
  if (!track.lanes[playerLane]) throw new Error(`Track has no lane ${playerLane}`);
  const rivalLane = playerLane === PLAYER_LANE ? RIVAL_LANE : PLAYER_LANE;
  const player = createCar('player', playerCar, playerLane);
  const rival = rivalCar ? createCar('rival', rivalCar, rivalLane) : null;
  const rivalDriver =
    rivalCar && !rivalHuman
      ? createRivalDriver(
          track.lanes[rivalLane],
          rivalCar.physics,
          createRng(deriveSeed(seed, RNG_STREAM.rivalSkill)),
          rivalSkill,
          rivalPersonality,
          rivalMistakeChance,
        )
      : null;
  const crashRngs: Record<RacerId, Rng> = {
    player: createRng(deriveSeed(seed, RNG_STREAM.playerCrash)),
    rival: createRng(deriveSeed(seed, RNG_STREAM.rivalCrash)),
  };
  const timing = createTiming();
  const cars = rival ? [player, rival] : [player];
  const racers: RacerId[] = rival ? ['player', 'rival'] : ['player'];
  /** The racers people drive (the rival too in local multiplayer). */
  const humans: RacerId[] = rival && rivalHuman ? ['player', 'rival'] : ['player'];
  const carOf = (id: RacerId): CarState => (id === 'rival' && rival ? rival : player);
  const lights =
    start === 'lights'
      ? createStartLights(createRng(deriveSeed(seed, RNG_STREAM.startLights)))
      : null;
  const standings = createStandings();
  let over = false;
  /** Drive people's cars home after the finish; built when first needed. */
  const coolDownProfiles: Partial<Record<RacerId, SpeedProfile>> = {};

  const barrier = barrierLine(track);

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
      track.terrain.height,
      barrier,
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

  /**
   * Starts the race on the first press, or runs the start lights. `held` is
   * each driver's throttle; any of them arms the lights, and each one who
   * presses during the reds gets a jump-start penalty.
   */
  function stepStart(held: Record<RacerId, boolean>, events: RaceEvent[]): void {
    if (timing.started) return;
    const anyHeld = humans.some((id) => held[id]);
    if (!lights) {
      if (anyHeld) {
        startClock(timing);
        events.push({ type: 'raceStart' });
      }
      return;
    }
    if (lights.phase === 'lights') {
      for (const id of humans) {
        if (held[id] && standings[id].penalty === 0) {
          standings[id].penalty += JUMP_START_PENALTY;
          events.push({ type: 'jumpStart', car: id, penalty: JUMP_START_PENALTY });
        }
      }
    }
    for (const event of stepStartLights(lights, anyHeld, SIM_STEP)) {
      if (event.type === 'startLight') events.push(event);
      else {
        startClock(timing);
        events.push({ type: 'raceStart' });
      }
    }
  }

  /** A person's throttle, or the cool-down driver's once that car has finished. */
  function humanThrottle(id: RacerId, held: boolean): boolean {
    if (standings[id].finishTime === null) return held;
    const car = carOf(id);
    const lane = track.lanes[car.laneIndex];
    const profile = (coolDownProfiles[id] ??= buildSpeedProfile(lane, car.definition.physics));
    return aiWantsThrottle(car, lane, profile, COOL_DOWN_SKILL);
  }

  function step(input: RaceInput): RaceEvent[] {
    const events: RaceEvent[] = [];
    const held: Record<RacerId, boolean> = {
      player: input.playerThrottle,
      rival: rivalHuman && (input.rivalThrottle ?? false),
    };
    stepStart(held, events);
    if (rivalDriver && rivalCatchUp && timing.started) {
      updateCatchUp(rivalDriver, gapToRival(standings), SIM_STEP);
    }
    const rivalThrottle = !rival
      ? false
      : rivalDriver
        ? rivalExpertSlip !== undefined
          ? expertWantsThrottle(
              rival,
              track.lanes[rivalLane],
              rival.definition.physics,
              rivalExpertSlip,
            )
          : rivalWantsThrottle(rival, track.lanes[rivalLane], rivalDriver)
        : humanThrottle('rival', held.rival);
    stepOneCar(player, 'player', humanThrottle('player', held.player), events);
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
