// Tests for the car physics: throttle ramp, top speed, cornering at and past
// the grip limit, slip healing and the deslot/respawn cycle.

import { describe, expect, it } from 'vitest';
import { createCar, type CarState } from '../src/sim/car';
import { buildLane, loopNormals, type Lane } from '../src/sim/lane';
import {
  cornerSafeSpeed,
  rampThrottle,
  settledSlip,
  steadyLoadLimit,
  stepCar,
  updateSlip,
} from '../src/sim/physics';
import { createRng } from '../src/sim/rng';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import {
  RESPAWN_DELAY,
  SIM_STEP,
  SLIP_HEAL_RATE,
  THROTTLE_FALL_RATE,
  THROTTLE_RISE_RATE,
} from '../src/sim/tuning';

const demoCar = getCar(DEMO_CAR_ID);
const { topSpeed: TOP_SPEED, grip: GRIP } = demoCar.physics;
const newCar = () => createCar('player', demoCar, 0);

/** A closed circular lane of the given radius. */
function circleLane(radius: number, samples = 1200): Lane {
  const points = Array.from({ length: samples }, (_, i) => {
    const a = (i / samples) * 2 * Math.PI;
    return { x: radius * Math.cos(a), z: radius * Math.sin(a) };
  });
  return buildLane(points, loopNormals(points), 0, { capCurvature: true });
}

/** Runs a car for `seconds`, holding the throttle whenever it is below `targetSpeed`. */
function cruise(car: CarState, lane: Lane, targetSpeed: number, seconds: number) {
  const rng = createRng(1);
  const steps = Math.round(seconds / SIM_STEP);
  let maxSlip = 0;
  for (let i = 0; i < steps; i++) {
    const events = stepCar(car, lane, car.speed < targetSpeed, SIM_STEP, true, rng);
    maxSlip = Math.max(maxSlip, car.slip);
    if (events.includes('deslot')) return { deslottedAfter: (i + 1) * SIM_STEP, maxSlip };
  }
  return { deslottedAfter: null, maxSlip };
}

describe('throttle ramp', () => {
  it('rises at THROTTLE_RISE_RATE and falls at THROTTLE_FALL_RATE per second', () => {
    expect(rampThrottle(0, true, 0.1)).toBeCloseTo(0.1 * THROTTLE_RISE_RATE, 12);
    expect(rampThrottle(1, false, 0.05)).toBeCloseTo(1 - 0.05 * THROTTLE_FALL_RATE, 12);
    expect(rampThrottle(0.95, true, 1)).toBe(1);
    expect(rampThrottle(0.05, false, 1)).toBe(0);
  });

  it('reaches full throttle after 0.25 s of fixed steps and zero after about 0.08 s', () => {
    let t = 0;
    for (let i = 0; i < 30; i++) t = rampThrottle(t, true, SIM_STEP);
    expect(t).toBeCloseTo(1, 12);
    t = 1;
    for (let i = 0; i < 9; i++) t = rampThrottle(t, false, SIM_STEP);
    expect(t).toBeCloseTo(0.1, 12);
    t = rampThrottle(t, false, SIM_STEP);
    expect(t).toBeCloseTo(0, 12);
  });
});

describe('straight-line speed', () => {
  it('approaches but never passes top speed at full throttle', () => {
    const lane = circleLane(5000, 4000); // effectively straight
    const car = newCar();
    const rng = createRng(1);
    let maxSpeed = 0;
    for (let i = 0; i < 10 / SIM_STEP; i++) {
      stepCar(car, lane, true, SIM_STEP, true, rng);
      maxSpeed = Math.max(maxSpeed, car.speed);
    }
    expect(car.speed).toBeGreaterThan(TOP_SPEED * 0.99);
    expect(maxSpeed).toBeLessThanOrEqual(TOP_SPEED);
  });

  it('slows down and stops when the throttle is released', () => {
    const lane = circleLane(5000, 4000);
    const car = newCar();
    car.speed = 20;
    const rng = createRng(1);
    for (let i = 0; i < 7 / SIM_STEP; i++) stepCar(car, lane, false, SIM_STEP, true, rng);
    expect(car.speed).toBe(0);
  });
});

describe('cornering on a constant-radius curve', () => {
  const radius = 10;
  const lane = circleLane(radius);
  const safeSpeed = cornerSafeSpeed(1 / radius, GRIP);

  it('has curvature 1 / radius all the way round', () => {
    for (const k of lane.curvature) expect(Math.abs(k)).toBeCloseTo(1 / radius, 4);
  });

  it('never deslots at 95% of the safe speed', () => {
    const car = newCar();
    car.speed = 0.95 * safeSpeed;
    const result = cruise(car, lane, 0.95 * safeSpeed, 20);
    expect(result.deslottedAfter).toBeNull();
    expect(result.maxSlip).toBe(0);
  });

  it('holds a steady slide just under the steady load limit', () => {
    const speed = safeSpeed * Math.sqrt(0.97 * steadyLoadLimit(newCar().definition.physics));
    expect(speed).toBeGreaterThan(1.2 * safeSpeed);
    const car = newCar();
    car.speed = speed;
    const result = cruise(car, lane, speed, 20);
    expect(result.deslottedAfter).toBeNull();
    expect(car.slip).toBeCloseTo(settledSlip(car.cornerLoad), 3);
  });

  it('deslots within a second when it comes in far over the steady load limit', () => {
    // Only a little over, the slide scrubs off enough speed to save the car.
    const speed = safeSpeed * Math.sqrt(1.3 * steadyLoadLimit(newCar().definition.physics));
    const car = newCar();
    car.speed = speed;
    const result = cruise(car, lane, speed, 1);
    expect(result.deslottedAfter).not.toBeNull();
    expect(car.mode).toBe('tumbling');
  });

  it('heals slip once back under the limit', () => {
    const car = newCar();
    car.speed = 1.15 * safeSpeed;
    cruise(car, lane, 1.15 * safeSpeed, 0.05);
    expect(car.slip).toBeGreaterThan(0);
    expect(car.mode).toBe('slotted');

    car.speed = 0.8 * safeSpeed;
    const result = cruise(car, lane, 0.8 * safeSpeed, 0.5);
    expect(result.deslottedAfter).toBeNull();
    expect(car.slip).toBe(0);
  });

  it('heals at SLIP_HEAL_RATE per second', () => {
    expect(updateSlip(0.3, 0.5, 0.1)).toBeCloseTo(0.3 - 0.1 * SLIP_HEAL_RATE, 12);
    expect(updateSlip(0.1, 1, 1)).toBe(0);
  });
});

describe('deslot and respawn', () => {
  it('throws the car up and out, then puts it back where it left after RESPAWN_DELAY', () => {
    const lane = circleLane(10);
    const car = newCar();
    // Well past the steady load limit, so the slide can't settle.
    car.speed = 1.6 * cornerSafeSpeed(1 / 10, GRIP);
    cruise(car, lane, car.speed, 1);
    expect(car.mode).toBe('tumbling');
    expect(car.speed).toBe(0);
    expect(car.velocity.y).toBeGreaterThan(0);
    const leftAt = car.distance;

    const rng = createRng(1);
    let tumbleSteps = 0;
    let respawned = false;
    let lowest = Infinity;
    while (!respawned && tumbleSteps < 1000) {
      respawned = stepCar(car, lane, true, SIM_STEP, true, rng).includes('respawn');
      lowest = Math.min(lowest, car.position.y);
      tumbleSteps++;
    }
    expect(respawned).toBe(true);
    expect(tumbleSteps * SIM_STEP).toBeCloseTo(RESPAWN_DELAY, 1);
    expect(lowest).toBeGreaterThanOrEqual(0);
    expect(car.mode).toBe('slotted');
    expect(car.distance).toBe(leftAt);
    expect(car.speed).toBe(0);
    expect(car.throttle).toBe(0);
    expect(car.slip).toBe(0);

    // Dropped back in from above, landing within a quarter second.
    stepCar(car, lane, false, SIM_STEP, true, rng);
    expect(car.position.y).toBeGreaterThan(1.3);
    for (let i = 0; i < 0.25 / SIM_STEP; i++) stepCar(car, lane, false, SIM_STEP, true, rng);
    expect(car.position.y).toBeCloseTo(0.05, 6);
  });
});
