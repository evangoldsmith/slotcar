// Car ratings and classes: the rating follows the cars' pace, the garage cars
// fall in the classes they were designed for, a class's medal times scale with
// its pace car, and the rival stays the same distance behind in every class.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import {
  CAR_CLASSES,
  carRating,
  classForRating,
  classMedalTimes,
  classOf,
  classRival,
  findClass,
  paceCarFor,
  parseCarClasses,
  parseTrackPaceCars,
} from '../src/sim/carClass';
import { DEMO_CAR_ID, GARAGE_CARS, getCar } from '../src/sim/cars';
import { carWithBuild } from '../src/sim/parts';
import { createRace, PLAYER_LANE } from '../src/sim/race';
import { RACE_TRACKS } from '../src/sim/tracks';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';

describe('car rating', () => {
  it('runs from 100 for all 1s to 999 for all 10s and rises with every stat', () => {
    expect(carRating({ speed: 1, acceleration: 1, handling: 1 })).toBe(100);
    expect(carRating({ speed: 10, acceleration: 10, handling: 10 })).toBe(999);
    const base = { speed: 5, acceleration: 5, handling: 5 };
    for (const key of ['speed', 'acceleration', 'handling'] as const) {
      expect(carRating({ ...base, [key]: 6 })).toBeGreaterThan(carRating(base));
    }
  });

  it('puts the garage cars in their classes, pinned', () => {
    expect(GARAGE_CARS.map((car) => `${car.id} ${carRating(car.stats)} ${classOf(car).id}`))
      .toMatchInlineSnapshot(`
        [
          "civic-type-r 473 B",
          "mx5 493 B",
          "m3 721 A",
          "gtr 739 A",
          "911 839 S",
          "f40 893 S",
        ]
      `);
  });

  it('rates a built car on its built stats', () => {
    const civic = getCar('civic-type-r');
    const hotHatch = carWithBuild(civic, {
      engine: 'street-tune',
      gearbox: 'short-gears',
      weight: 'stripped-interior',
    });
    expect(carRating(hotHatch.stats)).not.toBe(carRating(civic.stats));
    expect(classOf(hotHatch)).toBe(classForRating(carRating(hotHatch.stats)));
  });
});

describe('classes', () => {
  it('splits ratings at the class limits', () => {
    expect(classForRating(560).id).toBe('B');
    expect(classForRating(561).id).toBe('A');
    expect(classForRating(760).id).toBe('A');
    expect(classForRating(761).id).toBe('S');
    expect(classForRating(999).id).toBe('S');
  });

  it('rejects a broken classes file', () => {
    const good = { classes: CAR_CLASSES.map((c) => ({ ...c })) };
    expect(parseCarClasses(good)).toEqual(CAR_CLASSES);
    expect(() => parseCarClasses({ classes: good.classes.slice(1) })).toThrow(/3 classes/);
    const swapped = [good.classes[1], good.classes[0], good.classes[2]];
    expect(() => parseCarClasses({ classes: swapped })).toThrow(/must be B/);
    const falling = good.classes.map((c, i) => (i === 1 ? { ...c, maxRating: 500 } : c));
    expect(() => parseCarClasses({ classes: falling })).toThrow(/rise/);
  });

  it('keeps the first class medal times and scales the others down, in tenths', () => {
    const times = { bronze: 17.3, silver: 16.2, gold: 15.5 };
    expect(classMedalTimes(times, pinewoodPark.id, findClass('B'))).toBe(times);
    const a = classMedalTimes(times, pinewoodPark.id, findClass('A'));
    const s = classMedalTimes(times, pinewoodPark.id, findClass('S'));
    expect(a.gold).toBeLessThan(times.gold);
    expect(s.gold).toBeLessThan(a.gold);
    for (const time of [...Object.values(a), ...Object.values(s)]) {
      expect(Math.round(time * 10) / 10).toBe(time);
    }
    expect({ a, s }).toMatchInlineSnapshot(`
      {
        "a": {
          "bronze": 16.1,
          "gold": 14.4,
          "silver": 15.1,
        },
        "s": {
          "bronze": 15.6,
          "gold": 13.9,
          "silver": 14.6,
        },
      }
    `);
  });
});

/** Rival skill for the margin check (what the cup's top rivals used to drive at). */
const RIVAL_SKILL = 0.97;

describe('class rivals', () => {
  /** Five laps: the player's car driven at a fixed skill against its class's rival on normal. */
  function margin(carId: string, trackIndex: number): number {
    const track = RACE_TRACKS[trackIndex];
    if (track.kind !== 'path') throw new Error('path tracks only');
    const car = getCar(carId);
    const race = createRace({
      seed: 2,
      track,
      playerCar: car,
      rivalCar: classRival(getCar(DEMO_CAR_ID), classOf(car), track.id),
      laps: 5,
      // A fixed pace: this checks the class pace cars, not the difficulty settings.
      rivalSkill: RIVAL_SKILL,
      // Steady never pushes a corner, so this measures the pace cars, not luck.
      rivalPersonality: 'steady',
    });
    const lane = race.track.lanes[PLAYER_LANE];
    const profile = buildSpeedProfile(lane, car.physics);
    const finish: Record<string, number> = {};
    for (let i = 0; i < 120 * 400 && Object.keys(finish).length < 2; i++) {
      const events = race.step({
        playerThrottle: aiWantsThrottle(race.player, lane, profile, 0.95),
      });
      for (const e of events) if (e.type === 'finish') finish[e.car] = e.raceTime;
    }
    return finish.player / finish.rival - 1;
  }

  it('drives the class pace car with the rival look', () => {
    const rival = classRival(getCar(DEMO_CAR_ID), findClass('S'), pinewoodPark.id, {});
    expect(rival.model).toBe('demo');
    expect(rival.stats).toEqual(findClass('S').paceCar);
  });

  it('uses a track own pace car where one is set', () => {
    const own = { speed: 9, acceleration: 9, handling: 9 };
    const overrides = parseTrackPaceCars({ trackPaceCars: { [pinewoodPark.id]: { S: own } } });
    const rival = classRival(getCar(DEMO_CAR_ID), findClass('S'), pinewoodPark.id, overrides);
    expect(rival.stats).toEqual(own);
    expect(paceCarFor(findClass('A'), pinewoodPark.id, overrides)).toEqual(findClass('A').paceCar);
    expect(() => parseTrackPaceCars({ trackPaceCars: { nowhere: {} } })).toThrow(/unknown track/);
    expect(() => parseTrackPaceCars({ trackPaceCars: { [pinewoodPark.id]: { X: own } } })).toThrow(
      /unknown class/,
    );
  });

  it('stays about as far behind a typical car in every class, on every track', () => {
    for (let track = 0; track < RACE_TRACKS.length; track++) {
      const civic = margin('civic-type-r', track);
      for (const id of ['m3', '911']) {
        expect(Math.abs(margin(id, track) - civic)).toBeLessThan(0.012);
      }
    }
  });
});
