// The engine sound's pretend gearbox: revs stay in range, it shifts up as the
// car speeds up and back down as it slows, and it idles at rest.

import { describe, expect, it } from 'vitest';
import { ENGINES } from '../src/audio/engines';
import { createGearbox } from '../src/audio/gearbox';

describe('engine gearbox', () => {
  for (const [name, engine] of Object.entries(ENGINES)) {
    it(`${name}: idles at rest, shifts through the gears and never passes the redline`, () => {
      const gearbox = createGearbox(engine);
      expect(gearbox.step(0, 0, 0).rpm).toBe(engine.idleRpm);
      let time = 0;
      let highestGear = 0;
      for (let speed = 0; speed <= 36; speed += 0.05) {
        time += 1 / 60;
        const reading = gearbox.step(speed, 1, time);
        expect(reading.rpm).toBeLessThanOrEqual(engine.redlineRpm);
        expect(reading.rpm).toBeGreaterThanOrEqual(engine.idleRpm);
        highestGear = Math.max(highestGear, reading.gear);
      }
      expect(highestGear).toBeGreaterThanOrEqual(2);
      let gear = highestGear;
      for (let speed = 36; speed >= 0; speed -= 0.05) {
        time += 1 / 60;
        gear = gearbox.step(speed, 0, time).gear;
      }
      expect(gear).toBe(0);
    });
  }
});
