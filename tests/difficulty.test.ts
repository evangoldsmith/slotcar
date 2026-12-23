// The quick-race difficulty: Pinewood's hard rival covers more ground than
// its easy one: its best lap is quicker, with the same seed. Each step is a
// real gap (easy is meant to be beatable with a few offs), and an easy rival
// makes mistakes and sometimes flies off. `npm run difficulty` prints the table.

import { describe, expect, it } from 'vitest';
import { getCar } from '../src/sim/cars';
import { rivalEntries } from '../src/modes/fourCar';
import { createGroupRace, fourCarTrack } from '../src/sim/groupRace';
import { createRace } from '../src/sim/race';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import { summitHillClimb } from '../src/sim/tracks/summitHillClimb';
import { AI_EASY_MISTAKES_PER_LAP } from '../src/sim/tuning';

function rivalBestLap(level: { rivalSkill?: number; rivalExpertSlip?: number }): number {
  const car = getCar('civic-type-r');
  const race = createRace({
    seed: 7,
    track: pinewoodPark,
    playerCar: car,
    rivalCar: car,
    ...level,
  });
  race.step({ playerThrottle: true }); // first press starts the race
  for (let i = 0; i < 120 * 60; i++) race.step({ playerThrottle: false });
  return race.timing.cars.rival.bestLap ?? Infinity;
}

/** Mean lap over three laps of `seeds` races on a track, and the rival's offs. */
function rivalRaces(
  track: typeof pinewoodPark,
  level: { rivalSkill?: number; rivalExpertSlip?: number; rivalMistakesPerLap?: number },
  seeds: number,
) {
  const car = getCar('civic-type-r');
  let lap = 0;
  let offs = 0;
  for (let seed = 0; seed < seeds; seed++) {
    const race = createRace({ seed, track, playerCar: car, rivalCar: car, laps: 3, ...level });
    let time = Infinity;
    for (let i = 0; i < 120 * 300 && time === Infinity; i++) {
      for (const e of race.step({ playerThrottle: i === 0 })) {
        if (e.type === 'deslot' && e.car === 'rival') offs++;
        if (e.type === 'finish' && e.car === 'rival') time = e.raceTime;
      }
    }
    lap += time / 3;
  }
  return { lap: lap / seeds, offs };
}

describe('rival difficulty', () => {
  it('spaces easy, normal and hard at least 8% apart in lap time', () => {
    for (const track of [pinewoodPark, summitHillClimb]) {
      const { easy, normal, hard } = track.data.aiSkill;
      const easyRun = rivalRaces(
        track,
        { rivalSkill: easy, rivalMistakesPerLap: AI_EASY_MISTAKES_PER_LAP },
        6,
      );
      const normalRun = rivalRaces(track, { rivalSkill: normal }, 6);
      const hardRun = rivalRaces(track, { rivalExpertSlip: hard }, 1);
      expect(easyRun.lap / normalRun.lap).toBeGreaterThan(1.08);
      expect(normalRun.lap / hardRun.lap).toBeGreaterThan(1.08);
    }
  });

  it('lets an easy rival make mistakes and fly off', () => {
    const { easy } = summitHillClimb.data.aiSkill;
    const run = rivalRaces(
      summitHillClimb,
      { rivalSkill: easy, rivalMistakesPerLap: AI_EASY_MISTAKES_PER_LAP },
      20,
    );
    expect(run.offs).toBeGreaterThan(0);
  });

  it('a rival put back after a mistake takes that corner normally', () => {
    const car = getCar('civic-type-r');
    const race = createGroupRace({
      seed: 1,
      track: fourCarTrack(pinewoodPark),
      laps: 3,
      // So many mistakes that every corner is overcooked, so any could repeat.
      entrants: rivalEntries(pinewoodPark, car, car.defaultPaint, 0, 'easy').map((entrant) =>
        entrant.driver.type === 'ai'
          ? { ...entrant, driver: { ...entrant.driver, mistakesPerLap: 1000 } }
          : entrant,
      ),
    });
    const crashes: string[] = [];
    for (let i = 0; i < 120 * 60; i++) {
      for (const event of race.step([i === 0])) {
        if (event.type !== 'deslot') continue;
        const racer = race.racers[event.racer];
        crashes.push(`car ${event.racer}, lap ${racer.car.laps}, corner ${racer.ai?.corner}`);
      }
    }
    expect(crashes.length).toBeGreaterThan(3);
    expect(crashes).toEqual([...new Set(crashes)]);
  });

  it('hard laps faster than normal, and normal faster than easy', () => {
    const { easy, normal, hard } = pinewoodPark.data.aiSkill;
    const [easyLap, normalLap, hardLap] = [
      { rivalSkill: easy },
      { rivalSkill: normal },
      { rivalExpertSlip: hard },
    ].map(rivalBestLap);
    expect(normalLap).toBeLessThan(easyLap);
    expect(hardLap).toBeLessThan(normalLap);
  });

  it('the expert never crashes, even at its whole slip limit', () => {
    const car = getCar('911');
    const race = createRace({
      seed: 3,
      track: pinewoodPark,
      playerCar: car,
      rivalCar: car,
      rivalExpertSlip: 1,
    });
    race.step({ playerThrottle: true });
    for (let i = 0; i < 120 * 60; i++) {
      const events = race.step({ playerThrottle: false });
      expect(events.some((e) => e.type === 'deslot' && e.car === 'rival')).toBe(false);
    }
  });
});
