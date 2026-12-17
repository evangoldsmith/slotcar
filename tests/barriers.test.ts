// Barriers on a street circuit: a tumbling car that crosses the barrier line
// moving outward bounces back in at 0.3 of its outward speed with half its
// spin, and in real crashes on Harbor no car ends a step past the line.
// Respawn time is the same on every track. Tracks without barriers get none.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import { barrierLine, bounceOffBarrier } from '../src/sim/barriers';
import { createCar } from '../src/sim/car';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { stepTumble } from '../src/sim/physics';
import { createRace, PLAYER_LANE } from '../src/sim/race';
import { buildTrack, type Track } from '../src/sim/track';
import { harborStreetCircuit } from '../src/sim/tracks/harborStreetCircuit';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import { summitHillClimb } from '../src/sim/tracks/summitHillClimb';
import { RESPAWN_DELAY, SIM_STEP } from '../src/sim/tuning';

const car = getCar(DEMO_CAR_ID);
const harbor = buildTrack(harborStreetCircuit);

/** Signed distance of a point from the centerline sample nearest it, along that sample's normal. */
function lateral(track: Track, x: number, z: number): number {
  let best = 0;
  let bestDistance = Infinity;
  track.centerline.forEach((p, i) => {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  });
  const p = track.centerline[best];
  const n = track.normals[best];
  return (x - p.x) * n.x + (z - p.z) * n.z;
}

/** A tumbling car on a Harbor straight, `offset` from the centerline, moving straight outward. */
function flyerOnStraight(offset: number, outwardSpeed: number) {
  const lane = harbor.lanes[PLAYER_LANE];
  // Sample 0 is on the start straight.
  const flyer = createCar('player', car, PLAYER_LANE);
  flyer.mode = 'tumbling';
  flyer.respawnDistance = 0;
  const p = harbor.centerline[0];
  const n = harbor.normals[0];
  Object.assign(flyer.position, { x: p.x + n.x * offset, y: 1, z: p.z + n.z * offset });
  Object.assign(flyer.velocity, { x: n.x * outwardSpeed, y: 0, z: n.z * outwardSpeed });
  Object.assign(flyer.spin, { x: 4, y: 6, z: -2 });
  return { flyer, lane, normal: n };
}

describe('barriers', () => {
  it('are on Harbor at ±3.4 and nowhere else', () => {
    expect(barrierLine(harbor)?.offset).toBeCloseTo(3.4, 6);
    expect(barrierLine(buildTrack(pinewoodPark))).toBeNull();
    expect(barrierLine(buildTrack(summitHillClimb))).toBeNull();
  });

  it('reflect a car crossing the line outward at 0.3× and halve its spin', () => {
    const barrier = barrierLine(harbor);
    if (!barrier) throw new Error('Harbor has barriers');
    const { flyer, lane, normal } = flyerOnStraight(3.5, 10);
    expect(bounceOffBarrier(flyer, lane, barrier)).toBe(true);
    const outward = flyer.velocity.x * normal.x + flyer.velocity.z * normal.z;
    expect(outward).toBeCloseTo(-3, 6);
    expect(flyer.spin.y).toBeCloseTo(3, 6);
    expect(Math.abs(lateral(harbor, flyer.position.x, flyer.position.z))).toBeLessThanOrEqual(
      3.4 + 1e-9,
    );
  });

  it('leave a car alone inside the line, or already moving back in', () => {
    const barrier = barrierLine(harbor);
    if (!barrier) throw new Error('Harbor has barriers');
    const inside = flyerOnStraight(3.0, 10);
    expect(bounceOffBarrier(inside.flyer, inside.lane, barrier)).toBe(false);
    const returning = flyerOnStraight(3.5, -4);
    expect(bounceOffBarrier(returning.flyer, returning.lane, barrier)).toBe(false);
  });

  it('keep a flying car inside the line over a whole tumble', () => {
    const barrier = barrierLine(harbor);
    const { flyer, lane } = flyerOnStraight(2, 25);
    let widest = 0;
    for (let i = 0; i < RESPAWN_DELAY / SIM_STEP - 1; i++) {
      stepTumble(flyer, lane, SIM_STEP, harbor.terrain.height, barrier);
      widest = Math.max(widest, Math.abs(lateral(harbor, flyer.position.x, flyer.position.z)));
    }
    expect(widest).toBeLessThanOrEqual(3.4 + 1e-6);
  });

  it('keep every crashing car inside them in real races, and respawn takes the usual time', () => {
    let crashes = 0;
    for (const seed of [1, 2, 3]) {
      const race = createRace({ seed, track: harborStreetCircuit, playerCar: car, rivalCar: null });
      const lane = race.track.lanes[PLAYER_LANE];
      const profile = buildSpeedProfile(lane, car.physics);
      let deslotAt = -1;
      let step = 0;
      for (; step < 120 * 40; step++) {
        const events = race.step({
          playerThrottle: aiWantsThrottle(race.player, lane, profile, 1.3),
        });
        if (events.some((e) => e.type === 'deslot')) {
          crashes++;
          deslotAt = step;
        }
        if (events.some((e) => e.type === 'respawn')) {
          expect((step - deslotAt) * SIM_STEP).toBeCloseTo(RESPAWN_DELAY, 1);
        }
        if (race.player.mode === 'tumbling') {
          const { x, z } = race.player.position;
          expect(Math.abs(lateral(race.track, x, z))).toBeLessThanOrEqual(3.4 + 0.05);
        }
      }
    }
    expect(crashes).toBeGreaterThan(3);
    expect(RESPAWN_DELAY).toBe(1.7);
  });
});
