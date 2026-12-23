// A race for four cars. It uses the same physics, AI drivers, start
// lights and lap timing as the two-car race (race.ts), for any number of cars,
// each driven by a person or by the AI. It is still separate from the
// two-car race.ts; the two should become one before four-car races grow further.

import {
  aiWantsThrottle,
  buildSpeedProfile,
  createRivalDriver,
  rivalWantsThrottle,
  rollRivalSkill,
  updateCatchUp,
  type Personality,
  type RivalDriver,
  type SpeedProfile,
} from './ai';
import { barrierLine } from './barriers';
import { createCar, type CarState } from './car';
import type { CarDefinition } from './carStats';
import { expertWantsThrottle } from './expertDriver';
import { laneSlopeAngle, sampleLane } from './lane';
import { placeInSlot, stepCar } from './physics';
import { createRng, deriveSeed, type Rng } from './rng';
import { createStanding, recordDeslot, recordLap, recordSplits, type Standing } from './standings';
import { createStartLights, stepStartLights, type StartLights } from './startLights';
import {
  advanceClock,
  completeLap,
  countDeslot,
  createTiming,
  startClock,
  type Timing,
} from './timing';
import { buildTrack, type Track, type TrackDefinition } from './track';
import { COOL_DOWN_SKILL, JUMP_START_PENALTY, SIM_STEP } from './tuning';

/** Who drives a car: a person, the AI at a skill and style, or the expert at a share of its slip limit. */
export type GroupDriver =
  | { type: 'person' }
  | { type: 'ai'; skill: number; personality: Personality; mistakesPerLap: number }
  | { type: 'expert'; slip: number };

/** Four slots spread evenly over the 4.8-wide road every track has, units from its center. */
export const FOUR_LANES = [1.8, 0.6, -0.6, -1.8] as const;

/** The track with four slots on its usual road. */
export const fourCarTrack = (track: TrackDefinition): TrackDefinition => ({
  ...track,
  laneOffsets: FOUR_LANES,
});

export interface GroupEntrant {
  car: CarDefinition;
  driver: GroupDriver;
}

export interface GroupRacer {
  readonly car: CarState;
  readonly driver: GroupDriver;
  /** This car's own clock and laps, kept under 'player'. */
  readonly timing: Timing;
  readonly standing: Standing;
  /** The AI's plan for this car, or null when a person or the expert drives. */
  readonly ai: RivalDriver | null;
}

/** What happened in a step; `racer` is the car's index (its lane). */
export type GroupRaceEvent =
  | { type: 'raceStart' }
  | { type: 'startLight'; reds: number }
  | { type: 'jumpStart'; racer: number; penalty: number }
  | { type: 'deslot'; racer: number; x: number; z: number }
  | { type: 'respawn'; racer: number }
  | { type: 'lapComplete'; racer: number; lap: number; lapTime: number; isNewBest: boolean }
  | { type: 'finish'; racer: number; raceTime: number }
  | { type: 'raceOver' };

export interface GroupRaceOptions {
  seed: number;
  /** The track, with a slot for each entrant. */
  track: TrackDefinition;
  /** One per lane, in lane order. */
  entrants: readonly GroupEntrant[];
  laps: number;
  /** True for cup races: each AI car's pace follows its gap to the first person (ai.ts updateCatchUp). */
  catchUp?: boolean;
}

export interface GroupRace {
  readonly track: Track;
  readonly laps: number;
  readonly lights: StartLights;
  /** In lane order. */
  readonly racers: readonly GroupRacer[];
  readonly over: boolean;
  /** `throttles` holds each lane's throttle; the AI's own lanes are ignored. */
  step(throttles: readonly boolean[]): GroupRaceEvent[];
}

/** Random streams: one for the lights, then two per lane. */
const LIGHTS_STREAM = 0;
const crashStream = (lane: number) => 1 + lane * 2;
const driverStream = (lane: number) => 2 + lane * 2;

/** Seconds `racer` is behind `other` (negative when ahead) at the last split both reached; null before one. */
export function gapBetween(racer: GroupRacer, other: GroupRacer): number | null {
  const mine = racer.standing;
  const theirs = other.standing;
  if (mine.finishTime !== null && theirs.finishTime !== null) {
    return mine.finishTime - theirs.finishTime;
  }
  const last = Math.min(mine.splits.length, theirs.splits.length) - 1;
  if (last < 0) return null;
  return mine.splits[last] + mine.penalty - (theirs.splits[last] + theirs.penalty);
}

/** Lane indexes from first place to last: finished cars by race time, then the rest by gap. */
export function runningOrder(racers: readonly GroupRacer[]): number[] {
  const byPlace = (a: number, b: number): number => {
    const one = racers[a].standing;
    const two = racers[b].standing;
    if ((one.finishTime === null) !== (two.finishTime === null)) {
      return one.finishTime === null ? 1 : -1;
    }
    return (gapBetween(racers[a], racers[b]) ?? 0) || two.splits.length - one.splits.length;
  };
  return racers.map((_, lane) => lane).sort(byPlace);
}

/** Longest finishRace runs on for, steps (ten minutes): far longer than any car needs. */
const MAX_FINISH_STEPS = 600 / SIM_STEP;

/** Runs the race on, with no throttle from people, until every car is home. */
export function finishRace(race: GroupRace): void {
  const released = race.racers.map(() => false);
  for (let i = 0; i < MAX_FINISH_STEPS && !race.over; i++) race.step(released);
}

export function createGroupRace({
  seed,
  track: definition,
  entrants,
  laps,
  catchUp = false,
}: GroupRaceOptions): GroupRace {
  const track = buildTrack(definition);
  if (track.lanes.length !== entrants.length) throw new Error('A group race needs a car per lane');
  const lights = createStartLights(createRng(deriveSeed(seed, LIGHTS_STREAM)));
  const barrier = barrierLine(track);
  const crashRngs: Rng[] = entrants.map((_, lane) =>
    createRng(deriveSeed(seed, crashStream(lane))),
  );
  const racers = entrants.map(({ car, driver }, lane): GroupRacer => {
    const slot = track.lanes[lane];
    const state = createCar(driver.type === 'person' ? 'player' : 'rival', car, lane);
    placeInSlot(state, sampleLane(slot, 0), 0, laneSlopeAngle(slot, 0));
    const ai =
      driver.type === 'ai'
        ? createRivalDriver(
            slot,
            car.physics,
            createRng(deriveSeed(seed, driverStream(lane))),
            driver.skill,
            driver.personality,
            driver.mistakesPerLap,
          )
        : null;
    return { car: state, driver, ai, timing: createTiming(), standing: createStanding() };
  });
  /** Drive people's cars home after the finish; built when first needed. */
  const coolDown = new Map<number, SpeedProfile>();
  const person = racers.find(({ driver }) => driver.type === 'person');
  let started = false;
  let over = false;

  function followGap(): void {
    if (!person) return;
    for (const racer of racers) {
      if (racer.ai) updateCatchUp(racer.ai, gapBetween(person, racer), SIM_STEP);
    }
  }

  function stepStart(throttles: readonly boolean[], events: GroupRaceEvent[]): void {
    const pressing = racers.map((racer, lane) => racer.driver.type === 'person' && throttles[lane]);
    if (lights.phase === 'lights') {
      racers.forEach(({ standing }, racer) => {
        if (!pressing[racer] || standing.penalty > 0) return;
        standing.penalty = JUMP_START_PENALTY;
        events.push({ type: 'jumpStart', racer, penalty: JUMP_START_PENALTY });
      });
    }
    for (const event of stepStartLights(lights, pressing.includes(true), SIM_STEP)) {
      if (event.type === 'startLight') events.push(event);
      else {
        started = true;
        for (const { timing } of racers) startClock(timing);
        events.push({ type: 'raceStart' });
      }
    }
  }

  function wantsThrottle(lane: number, held: boolean): boolean {
    const { car, driver, ai, standing } = racers[lane];
    const slot = track.lanes[lane];
    if (ai) return rivalWantsThrottle(car, slot, ai);
    if (driver.type === 'expert') {
      return expertWantsThrottle(car, slot, car.definition.physics, driver.slip);
    }
    if (standing.finishTime === null) return held;
    const profile = coolDown.get(lane) ?? buildSpeedProfile(slot, car.definition.physics);
    coolDown.set(lane, profile);
    return aiWantsThrottle(car, slot, profile, COOL_DOWN_SKILL);
  }

  function stepRacer(racer: number, held: boolean, events: GroupRaceEvent[]): void {
    const { car, ai, timing, standing } = racers[racer];
    for (const happened of stepCar(
      car,
      track.lanes[racer],
      wantsThrottle(racer, held),
      SIM_STEP,
      started,
      crashRngs[racer],
      track.floor,
      barrier,
    )) {
      if (happened === 'lap') {
        const { lapTime, isNewBest } = completeLap(timing, 'player');
        recordLap(standing);
        events.push({ type: 'lapComplete', racer, lap: car.laps, lapTime, isNewBest });
        if (ai) rollRivalSkill(ai);
        if (car.laps === laps) {
          standing.finishTime = timing.clock + standing.penalty;
          events.push({ type: 'finish', racer, raceTime: standing.finishTime });
        }
      } else if (happened === 'deslot') {
        countDeslot(timing, 'player');
        recordDeslot(standing);
        events.push({ type: 'deslot', racer, x: car.position.x, z: car.position.z });
      } else {
        events.push({ type: 'respawn', racer });
      }
    }
  }

  return {
    track,
    laps,
    lights,
    racers,
    get over() {
      return over;
    },
    step(throttles) {
      const events: GroupRaceEvent[] = [];
      if (!started) stepStart(throttles, events);
      if (started && catchUp) followGap();
      racers.forEach(({ car, timing, standing }, lane) => {
        stepRacer(lane, throttles[lane] ?? false, events);
        advanceClock(timing, SIM_STEP);
        if (started) recordSplits(standing, car, track.lanes[lane].length, timing.clock);
      });
      if (!over && racers.every(({ standing }) => standing.finishTime !== null)) {
        over = true;
        events.push({ type: 'raceOver' });
      }
      return events;
    },
  };
}
