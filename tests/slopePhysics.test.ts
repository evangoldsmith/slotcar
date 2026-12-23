// Slope, crest and dip physics: gravity along the slope changes the speed a
// car tops out at, a sharp crest throws a fast car off the road but not a slow
// one, and a dip presses the car down so a corner holds at a higher speed.

import { describe, expect, it } from 'vitest';
import { createCar } from '../src/sim/car';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { buildLane, type Lane } from '../src/sim/lane';
import {
  cornerLoad,
  crestFactor,
  effectiveGrip,
  longitudinalAcceleration,
  stepCar,
} from '../src/sim/physics';
import { createRng } from '../src/sim/rng';
import { GRAVITY, MAX_DIP_GRIP, SIM_STEP } from '../src/sim/tuning';

const car = getCar(DEMO_CAR_ID);
const physics = car.physics;

/** Speed after holding the throttle for a long time on a constant slope, units/s. */
function topSpeedOn(slope: number): number {
  let speed = 0;
  for (let i = 0; i < 120 * 30; i++) {
    speed += longitudinalAcceleration(speed, 1, physics, slope) * SIM_STEP;
  }
  return speed;
}

/** A big, nearly straight loop with one hump (a crest) halfway round. */
function crestLane(hump: number): Lane {
  const n = 4000;
  const radius = 200;
  const centerline = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: Math.cos(a) * radius, z: Math.sin(a) * radius };
  });
  const normals = centerline.map((p) => ({ x: p.x / radius, z: p.z / radius }));
  const length = 2 * Math.PI * radius;
  const elevation = new Float64Array(n).map((_, i) => {
    const s = (i / n) * length - length / 2;
    return hump * Math.exp(-((s / 8) ** 2));
  });
  return buildLane(centerline, normals, 0, { capCurvature: true, elevation });
}

/** Drives a slotted car at a steady speed over the crest. True if it left the slot. */
function flewOff(lane: Lane, speed: number): boolean {
  const racer = createCar('player', car, 0);
  racer.distance = lane.length / 2 - 30;
  racer.speed = speed;
  racer.throttle = 1;
  const rng = createRng(1);
  for (let i = 0; i < 120 * 4 && racer.distance < lane.length / 2 + 20; i++) {
    racer.speed = speed; // hold the speed so only the crest decides
    stepCar(racer, lane, true, SIM_STEP, true, rng);
    // With no grip over the crest, the heading must stay a real number.
    expect(Number.isFinite(racer.rotation.y) && Number.isFinite(racer.tailYaw)).toBe(true);
    if (racer.mode !== 'slotted') return true;
  }
  return false;
}

describe('slope physics', () => {
  it('tops out lower uphill and higher downhill than on the flat', () => {
    const flat = topSpeedOn(0);
    expect(flat).toBeCloseTo(physics.topSpeed, 0);
    expect(topSpeedOn(0.1)).toBeLessThan(flat - 1);
    expect(topSpeedOn(-0.1)).toBeGreaterThan(flat + 1);
  });

  it('measures slope and vertical curvature along the lane', () => {
    const lane = crestLane(3);
    const crest = Math.round(lane.count / 2);
    expect(Math.abs(lane.slope[crest])).toBeLessThan(0.01);
    expect(lane.slope[crest - 25]).toBeGreaterThan(0.1);
    expect(lane.slope[crest + 25]).toBeLessThan(-0.1);
    expect(lane.verticalCurvature[crest]).toBeLessThan(-0.03);
  });

  it('throws a fast car off a sharp crest but not a slow one', () => {
    const lane = crestLane(3);
    const crest = Math.round(lane.count / 2);
    const liftSpeed = Math.sqrt(GRAVITY / -lane.verticalCurvature[crest]);
    expect(crestFactor(liftSpeed, lane.verticalCurvature[crest])).toBeCloseTo(0, 6);
    expect(flewOff(lane, liftSpeed + 3)).toBe(true);
    expect(flewOff(lane, liftSpeed - 5)).toBe(false);
    expect(flewOff(crestLane(0), physics.topSpeed)).toBe(false);
  });

  it('loses grip over a crest and gains it in a dip, up to the cap', () => {
    expect(effectiveGrip(physics.grip, 20, 0)).toBe(physics.grip);
    expect(effectiveGrip(physics.grip, 20, -0.02)).toBeLessThan(physics.grip);
    expect(effectiveGrip(physics.grip, 20, 0.02)).toBeGreaterThan(physics.grip);
    expect(effectiveGrip(physics.grip, 40, 1)).toBe(physics.grip * MAX_DIP_GRIP);
    expect(effectiveGrip(physics.grip, 40, -1)).toBe(0);
  });

  it('holds a corner in a dip at a speed that slides on the flat', () => {
    const curvature = 0.1;
    const speed = Math.sqrt(physics.grip / curvature) * 1.1;
    expect(cornerLoad(speed, curvature, physics.grip)).toBeGreaterThan(1);
    const dipGrip = effectiveGrip(physics.grip, speed, 0.05);
    expect(cornerLoad(speed, curvature, dipGrip)).toBeLessThan(1);
  });
});
