// The quick-race difficulty: Pinewood's hard rival covers more ground than
// its easy one: its best lap is quicker, with the same seed.

import { describe, expect, it } from 'vitest';
import { getCar } from '../src/sim/cars';
import { createRace } from '../src/sim/race';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';

function rivalBestLap(skill: number): number {
  const car = getCar('civic-type-r');
  const race = createRace({
    seed: 7,
    track: pinewoodPark,
    playerCar: car,
    rivalCar: car,
    rivalSkill: skill,
  });
  race.step({ playerThrottle: true }); // first press starts the race
  for (let i = 0; i < 120 * 60; i++) race.step({ playerThrottle: false });
  return race.timing.cars.rival.bestLap ?? Infinity;
}

describe('rival difficulty', () => {
  it('hard laps faster than normal, and normal faster than easy', () => {
    const { easy, normal, hard } = pinewoodPark.data.aiSkill;
    const [easyLap, normalLap, hardLap] = [easy, normal, hard].map(rivalBestLap);
    expect(normalLap).toBeLessThan(easyLap);
    expect(hardLap).toBeLessThan(normalLap);
  });
});
