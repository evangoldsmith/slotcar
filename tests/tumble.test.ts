// A car that flies off bounces off the floor instead of passing through it:
// the lowest corner of its body box never ends a step below the ground, and
// over the bridge it lands on the deck rather than falling through it.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import { createCar } from '../src/sim/car';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { floorGap, stepTumble } from '../src/sim/physics';
import { createRace, PLAYER_LANE } from '../src/sim/race';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import { buildTrack } from '../src/sim/track';
import { FLAT_FLOOR } from '../src/sim/floor';
import { RACE_TRACKS } from '../src/sim/tracks';
import { ROAD_SURFACE_LIFT, CAR_SCALE, SIM_STEP, TUMBLE_BODY } from '../src/sim/tuning';

const car = getCar(DEMO_CAR_ID);

describe('tumble body box', () => {
  it('has its lowest corner at the origin when upright and a body height down when upside down', () => {
    const flyer = createCar('player', car, PLAYER_LANE);
    expect(floorGap(flyer, FLAT_FLOOR)).toBeCloseTo(0, 12);
    flyer.rotation.z = Math.PI;
    expect(floorGap(flyer, FLAT_FLOOR)).toBeCloseTo(-TUMBLE_BODY[car.model].height * CAR_SCALE, 12);
    // Nose down: the tail swings up, the front corner stays lowest.
    Object.assign(flyer.rotation, { x: 0.5, z: 0 });
    expect(floorGap(flyer, FLAT_FLOOR)).toBeLessThan(0);
  });

  it.each(RACE_TRACKS.map((track) => [track.id, track] as const))(
    'on %s, crashes never go through the floor and come to rest on it',
    (_, track) => {
      const f40 = getCar('f40');
      let crashes = 0;
      const resting: number[] = [];
      for (const seed of [1, 2, 3]) {
        const race = createRace({ seed, track, playerCar: f40, rivalCar: null });
        const lane = race.track.lanes[PLAYER_LANE];
        const profile = buildSpeedProfile(lane, f40.physics);
        let gap = 0;
        for (let i = 0; i < 120 * 50; i++) {
          const events = race.step({
            playerThrottle: aiWantsThrottle(race.player, lane, profile, 1.4),
          });
          if (events.some((e) => e.type === 'deslot')) crashes++;
          if (events.some((e) => e.type === 'respawn')) resting.push(gap);
          if (race.player.mode !== 'tumbling') continue;
          // The step it leaves the slot, it still lies along the road.
          if (events.some((e) => e.type === 'deslot')) continue;
          gap = floorGap(race.player, race.track.floor);
          expect(gap).toBeGreaterThanOrEqual(-0.005);
        }
      }
      expect(crashes).toBeGreaterThan(3);
      // Everywhere but Summit every car has come to rest by the time it is put back.
      // There, some are still bouncing down the mountainside.
      const settled = resting.filter((gap) => gap < 0.03).length / resting.length;
      if (track.id === 'summit-hill-climb') expect(settled).toBeGreaterThan(0.7);
      else expect(settled).toBe(1);
    },
  );

  it('lands on the bridge deck instead of falling through it', () => {
    const track = buildTrack(pinewoodPark);
    const lane = track.lanes[PLAYER_LANE];
    let top = 0;
    for (let i = 1; i < lane.count; i++) if (lane.elevation[i] > lane.elevation[top]) top = i;
    const deck = lane.elevation[top];
    const flyer = createCar('player', car, PLAYER_LANE);
    flyer.mode = 'tumbling';
    Object.assign(flyer.position, { x: lane.points[top].x, y: deck + 2, z: lane.points[top].z });
    for (let i = 0; i < 100; i++) stepTumble(flyer, lane, SIM_STEP, track.floor);
    expect(floorGap(flyer, track.floor)).toBeCloseTo(0, 1);
    expect(flyer.position.y).toBeCloseTo(deck + ROAD_SURFACE_LIFT, 1);
  });
});
