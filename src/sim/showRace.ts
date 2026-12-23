// A four-car race to look at: the title screen's backdrop and the track
// pictures. It never ends, and the cars wait for each other so they stay in a
// pack. It opens already under way.

import { aiWantsThrottle, buildSpeedProfile } from './ai';
import { classOf, classRival } from './carClass';
import { getCar } from './cars';
import type { CarDefinition, CarPaint } from './carStats';
import { createGroupRace, fourCarTrack, type GroupRace, type GroupRaceEvent } from './groupRace';
import type { TrackDefinition } from './track';
import {
  SHOW_HEAD_START,
  SHOW_PACK_PLACES,
  SHOW_SKILL,
  SHOW_SKILL_MAX,
  SHOW_SKILL_MIN,
  SHOW_SKILL_PER_UNIT,
  SIM_STEP,
} from './tuning';

/** Any fixed seed: the show only needs to look alive. */
const SHOW_SEED = 2024;
/** The cars and their colors, in lane order. They all drive the first one's class pace car. */
const SHOW_CARS = [
  { id: 'm3', body: '#ff4d4d' },
  { id: 'mx5', body: '#3a7bff' },
  { id: '911', body: '#ffd23f' },
  { id: 'gtr', body: '#ff8fc7' },
] as const;

export interface ShowRace {
  readonly race: GroupRace;
  /** In lane order. */
  readonly paints: readonly CarPaint[];
  /** Advances the race by one SIM_STEP. */
  step(): GroupRaceEvent[];
}

export function createShowRace(definition: TrackDefinition): ShowRace {
  const carClass = classOf(getCar(SHOW_CARS[0].id));
  const cars = SHOW_CARS.map(({ id }): CarDefinition =>
    classRival(getCar(id), carClass, definition.id),
  );
  const race = createGroupRace({
    seed: SHOW_SEED,
    track: fourCarTrack(definition),
    entrants: cars.map((car) => ({ car, driver: { type: 'person' } })),
    laps: Infinity,
  });
  const { track, racers, lights } = race;
  const profiles = racers.map((_, i) => buildSpeedProfile(track.lanes[i], cars[i].physics));
  /** The road's length as every lane counts it, units. */
  const lapLength = track.lanes[0].length;
  const progress = () =>
    racers.map(({ car }, i) => (car.laps + car.distance / track.lanes[i].length) * lapLength);

  function step(): GroupRaceEvent[] {
    // Everyone presses once, then waits for green.
    if (lights.phase !== 'green') return race.step(racers.map(() => lights.phase === 'grid'));
    const travelled = progress();
    const middle = travelled.reduce((sum, d) => sum + d, 0) / travelled.length;
    return race.step(
      racers.map(({ car }, i) => {
        const behind = middle + SHOW_PACK_PLACES[i] - travelled[i];
        const wanted = SHOW_SKILL + behind * SHOW_SKILL_PER_UNIT;
        const skill = Math.min(SHOW_SKILL_MAX, Math.max(SHOW_SKILL_MIN, wanted));
        return aiWantsThrottle(car, track.lanes[i], profiles[i], skill);
      }),
    );
  }

  for (let i = 0; i < SHOW_HEAD_START / SIM_STEP; i++) step();
  return {
    race,
    paints: SHOW_CARS.map(({ id, body }) => ({ ...getCar(id).defaultPaint, body })),
    step,
  };
}
