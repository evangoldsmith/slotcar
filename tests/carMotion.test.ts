// Drawing cars part-way between simulation steps: evenly spaced frames get
// evenly spaced cars, jumps are never smeared, and the race is never touched.

import { describe, expect, it } from 'vitest';
import { createCarMotion } from '../src/render/carMotion';
import { cloneCar } from '../src/sim/car';
import { getCar, STARTER_CAR_ID } from '../src/sim/cars';
import { createRace } from '../src/sim/race';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';

const civic = getCar(STARTER_CAR_ID);
const newRace = () =>
  createRace({ seed: 5, track: pinewoodPark, playerCar: civic, rivalCar: null });

describe('car motion between steps', () => {
  it('draws the step before at 0, the latest at 1 and the middle half-way', () => {
    const race = newRace();
    for (let i = 0; i < 120; i++) race.step({ playerThrottle: true });
    const motion = createCarMotion();
    motion.beforeStep(race.player);
    const before = cloneCar(race.player);
    race.step({ playerThrottle: true });
    const after = race.player;
    expect(motion.at(after, 0).position.x).toBeCloseTo(before.position.x, 9);
    expect(motion.at(after, 0).distance).toBeCloseTo(before.distance, 9);
    expect(motion.at(after, 1)).toBe(after);
    const middle = motion.at(after, 0.5);
    expect(middle.position.z).toBeCloseTo((before.position.z + after.position.z) / 2, 9);
    expect(middle.odometer).toBeCloseTo((before.odometer + after.odometer) / 2, 9);
  });

  it('turns the short way when a heading wraps from +π to -π', () => {
    const { player } = newRace();
    const motion = createCarMotion();
    player.rotation.y = Math.PI - 0.01;
    motion.beforeStep(player);
    player.rotation.y = -Math.PI + 0.01;
    expect(Math.abs(motion.at(player, 0.5).rotation.y)).toBeCloseTo(Math.PI, 6);
  });

  it('stays near the line when a lap is completed', () => {
    const { player } = newRace();
    const motion = createCarMotion();
    player.distance = 199.9;
    player.odometer = 199.9;
    motion.beforeStep(player);
    player.distance = 0.1;
    player.odometer = 200.1;
    expect(motion.at(player, 0.5).distance).toBeCloseTo(0, 9);
  });

  it("does not smear a respawn or a new race's car", () => {
    const { player } = newRace();
    const motion = createCarMotion();
    player.mode = 'tumbling';
    motion.beforeStep(player);
    player.mode = 'slotted';
    expect(motion.at(player, 0.5)).toBe(player);
    const restarted = newRace().player;
    expect(motion.at(restarted, 0.5)).toBe(restarted);
  });

  it('leaves the race exactly as it would be without it', () => {
    const plain = newRace();
    const drawn = newRace();
    const motion = createCarMotion();
    for (let i = 0; i < 120 * 20; i++) {
      const throttle = i % 200 < 150;
      plain.step({ playerThrottle: throttle });
      motion.beforeStep(drawn.player);
      drawn.step({ playerThrottle: throttle });
      motion.at(drawn.player, 0.37);
    }
    expect(drawn.player).toEqual(plain.player);
  });
});
