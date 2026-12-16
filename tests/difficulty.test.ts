// The quick-race difficulty: Pinewood's hard rival covers more ground than
// its easy one: its best lap is quicker, with the same seed.

import { describe, expect, it } from 'vitest';
import { getCar } from '../src/sim/cars';
import { createRace } from '../src/sim/race';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';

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

describe('rival difficulty', () => {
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
