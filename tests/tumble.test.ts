// A car that flies off bounces off the floor instead of passing through it:
// the lowest corner of its body box never ends a step below the ground, and
// over the bridge it lands on the deck rather than falling through it.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import { createCar } from '../src/sim/car';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { lowestBodyOffset, stepTumble } from '../src/sim/physics';
import { createRace, PLAYER_LANE } from '../src/sim/race';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import { buildTrack } from '../src/sim/track';
import { SIM_STEP, TUMBLE_BODY_HEIGHT } from '../src/sim/tuning';

const car = getCar(DEMO_CAR_ID);

describe('tumble body box', () => {
  it('has its lowest corner at the origin when upright and a body height down when upside down', () => {
    expect(lowestBodyOffset({ x: 0, z: 0 })).toBeCloseTo(0, 12);
    expect(lowestBodyOffset({ x: 0, z: Math.PI })).toBeCloseTo(-TUMBLE_BODY_HEIGHT, 12);
    // Nose down: the tail swings up, the front corner stays lowest.
    expect(lowestBodyOffset({ x: 0.5, z: 0 })).toBeLessThan(0);
  });

  it('never ends a step below the ground in crashes', () => {
    let crashes = 0;
    for (const seed of [1, 2, 3]) {
      const race = createRace({ seed, track: pinewoodPark, playerCar: car, rivalCar: null });
      const lane = race.track.lanes[PLAYER_LANE];
      const profile = buildSpeedProfile(lane, car.physics);
      for (let i = 0; i < 120 * 40; i++) {
        const events = race.step({
          playerThrottle: aiWantsThrottle(race.player, lane, profile, 1.25),
        });
        if (events.some((e) => e.type === 'deslot')) crashes++;
        if (race.player.mode === 'tumbling') {
          const bottom = race.player.position.y + lowestBodyOffset(race.player.rotation);
          expect(bottom).toBeGreaterThanOrEqual(-1e-9);
        }
      }
    }
    expect(crashes).toBeGreaterThan(3);
  });

  it('keeps a finite heading when the 911 flies off the bridge crest flat out', () => {
    const race = createRace({
      seed: 1,
      track: pinewoodPark,
      playerCar: getCar('911'),
      rivalCar: null,
    });
    let crestLaunches = 0;
    let wasSlotted = true;
    for (let i = 0; i < 120 * 30; i++) {
      race.step({ playerThrottle: true });
      const { player } = race;
      if (player.mode === 'tumbling' && wasSlotted && player.velocity.y > 10) crestLaunches++;
      wasSlotted = player.mode === 'slotted';
      expect(Number.isFinite(player.rotation.y)).toBe(true);
      expect(Number.isFinite(player.tailYaw)).toBe(true);
    }
    expect(crestLaunches).toBeGreaterThan(0);
  });

  it('lands on the bridge deck instead of falling through it', () => {
    const track = buildTrack(pinewoodPark);
    const lane = track.lanes[PLAYER_LANE];
    let top = 0;
    for (let i = 1; i < lane.count; i++) if (lane.elevation[i] > lane.elevation[top]) top = i;
    const deck = lane.elevation[top];
    const flyer = createCar('player', car, PLAYER_LANE);
    flyer.mode = 'tumbling';
    Object.assign(flyer.position, { x: lane.points[top].x, y: deck + 2, z: lane.points[top].z });
    for (let i = 0; i < 100; i++) stepTumble(flyer, lane, SIM_STEP);
    expect(flyer.position.y + lowestBodyOffset(flyer.rotation)).toBeCloseTo(deck, 1);
  });
});
