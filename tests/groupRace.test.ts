// The four-car race, on every track: it is repeatable, every car finishes, the
// running order matches the finish, and the four lanes are close to even.

import { describe, expect, it } from 'vitest';
import { peopleEntries, rivalEntries } from '../src/modes/fourCar';
import { RACE_TRACKS } from '../src/sim/tracks';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import { getCar, STARTER_CAR_ID } from '../src/sim/cars';
import { expertWantsThrottle } from '../src/sim/expertDriver';
import type { TrackDefinition } from '../src/sim/track';
import {
  fourCarTrack,
  createGroupRace,
  finishRace,
  runningOrder,
  type GroupRaceEvent,
} from '../src/sim/groupRace';

const civic = getCar(STARTER_CAR_ID);
/** Longest a race may take before a test gives up, steps (three minutes). */
const MAX_STEPS = 120 * 180;

/** Races to the end with near-perfect people, who tap to start the lights. */
function run(
  entrants: ReturnType<typeof peopleEntries>,
  laps: number,
  track: TrackDefinition = pinewoodPark,
) {
  const race = createGroupRace({ seed: 4, track: fourCarTrack(track), entrants, laps });
  const events: GroupRaceEvent[] = [];
  for (let i = 0; i < MAX_STEPS && !race.over; i++) {
    const held = race.racers.map(({ car }, lane) =>
      race.lights.phase === 'green'
        ? expertWantsThrottle(car, race.track.lanes[lane], car.definition.physics, 0.6)
        : race.lights.phase === 'grid',
    );
    events.push(...race.step(held));
  }
  return { race, events };
}

describe('four-car race', () => {
  it('repeats exactly for the same seed and inputs', () => {
    const entries = rivalEntries(pinewoodPark, civic, civic.defaultPaint, 1, 'easy');
    expect(run(entries, 1).events).toEqual(run(entries, 1).events);
  });

  it.each(['easy', 'normal', 'hard'] as const)('brings everyone home on %s', (difficulty) => {
    const { race, events } = run(
      rivalEntries(pinewoodPark, civic, civic.defaultPaint, 2, difficulty),
      2,
    );
    expect(race.over).toBe(true);
    expect(events.filter((e) => e.type === 'raceOver')).toHaveLength(1);
    const times = runningOrder(race.racers).map((lane) => race.racers[lane].standing.finishTime);
    expect(times).toEqual([...times].sort((a, b) => (a ?? 0) - (b ?? 0)));
  });

  it('puts the player in the lane they picked', () => {
    const entries = rivalEntries(pinewoodPark, civic, civic.defaultPaint, 3, 'normal');
    expect(entries.map((entry) => entry.driver.type)).toEqual(['ai', 'ai', 'ai', 'person']);
  });

  it('penalizes only the person who jumps the start', () => {
    const race = createGroupRace({
      seed: 1,
      track: fourCarTrack(pinewoodPark),
      entrants: peopleEntries(civic, civic.defaultPaint),
      laps: 1,
    });
    race.step([true, false, false, false]);
    race.step([false, false, false, false]);
    race.step([false, false, true, false]);
    expect(race.racers.map(({ standing }) => standing.penalty > 0)).toEqual([
      false,
      false,
      true,
      false,
    ]);
  });

  it('runs on to the finish without people, for a cup', () => {
    const entrants = rivalEntries(pinewoodPark, civic, civic.defaultPaint, 0, 'normal');
    const race = createGroupRace({
      seed: 2,
      track: fourCarTrack(pinewoodPark),
      entrants,
      laps: 1,
      catchUp: true,
    });
    while (race.racers[0].standing.finishTime === null) {
      race.step([
        race.lights.phase === 'green'
          ? expertWantsThrottle(race.racers[0].car, race.track.lanes[0], civic.physics, 0.6)
          : race.lights.phase === 'grid',
      ]);
    }
    finishRace(race);
    expect(race.over).toBe(true);
  });

  it('eases AI cars off for a person far behind, only with catch-up on', () => {
    const paces = [true, false].map((catchUp) => {
      const race = createGroupRace({
        seed: 2,
        track: fourCarTrack(pinewoodPark),
        entrants: rivalEntries(pinewoodPark, civic, civic.defaultPaint, 0, 'normal'),
        laps: 3,
        catchUp,
      });
      // Under half the time on the throttle: slow, but it keeps reaching splits.
      for (let i = 0; i < 120 * 40; i++) race.step([i === 0 || i % 120 < 50]);
      return race.racers[1].ai?.pace;
    });
    expect(paces[0]).toBeLessThan(1);
    expect(paces[1]).toBe(1);
  });

  describe.each(RACE_TRACKS.map((track) => [track.id, track] as const))('on %s', (_, track) => {
    it('gives four equal drivers best laps within 2.5% of each other', () => {
      const { race } = run(peopleEntries(civic, civic.defaultPaint), 2, track);
      const laps = race.racers.map(({ timing }) => timing.cars.player.bestLap ?? Infinity);
      expect(Math.max(...laps) / Math.min(...laps)).toBeLessThan(1.025);
    });

    it.each(['easy', 'hard'] as const)('brings three %s rivals home', (difficulty) => {
      const entries = rivalEntries(track, civic, civic.defaultPaint, 0, difficulty);
      expect(run(entries, 1, track).race.over).toBe(true);
    });
  });
});
