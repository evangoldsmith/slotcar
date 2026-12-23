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
          "civic-type-r 438 B",
          "bus 327 B",
          "mx5 462 B",
          "ae86 469 B",
          "m3 681 A",
          "mustang 639 A",
          "supra 674 A",
          "gtr 707 A",
          "countach 788 S",
          "911 824 S",
          "f40 882 S",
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
    expect(classForRating(530).id).toBe('B');
    expect(classForRating(531).id).toBe('A');
    expect(classForRating(735).id).toBe('A');
    expect(classForRating(736).id).toBe('S');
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

  it('sets medal times from each class pace car, quicker for faster classes, in tenths', () => {
    const multiples = { bronze: 1.05, silver: 0.985, gold: 0.94 };
    const b = classMedalTimes(multiples, pinewoodPark.id, findClass('B'));
    const a = classMedalTimes(multiples, pinewoodPark.id, findClass('A'));
    const s = classMedalTimes(multiples, pinewoodPark.id, findClass('S'));
    expect(a.gold).toBeLessThan(b.gold);
    expect(s.gold).toBeLessThan(a.gold);
    for (const time of [b, a, s].flatMap((times) => Object.values(times))) {
      expect(Math.round(time * 10) / 10).toBe(time);
    }
    expect({ b, a, s }).toMatchInlineSnapshot(`
      {
        "a": {
          "bronze": 20.7,
          "gold": 18.5,
          "silver": 19.4,
        },
        "b": {
          "bronze": 21.6,
          "gold": 19.4,
          "silver": 20.3,
        },
        "s": {
          "bronze": 20.1,
          "gold": 18,
          "silver": 18.9,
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
