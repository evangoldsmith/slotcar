// Tests for the car data in data/cars/ and the stat-to-physics mapping.
// The expected numbers come from the spec's "Starting roster" table.

import { describe, expect, it } from 'vitest';
import { carPhysics, parseCarDefinition } from '../src/sim/carStats';
import { CARS, DEMO_CAR_ID, GARAGE_CARS, getCar, STARTER_CAR_ID } from '../src/sim/cars';
import { cornerSafeSpeed } from '../src/sim/physics';
import { PACE } from '../src/sim/tuning';
import { MPH_PER_UNIT_SPEED } from '../src/ui/format';

const mph = (unitsPerSecond: number) => Math.round(unitsPerSecond * MPH_PER_UNIT_SPEED);

describe('stat mapping', () => {
  // Softer and more slidey than the demo's own values since the smooth-driving retune.
  it('gives the demo car its pinned values, slowed by PACE', () => {
    const demo = carPhysics({ speed: 5, acceleration: 4, handling: 4 });
    expect(demo.topSpeed / PACE).toBeCloseTo(29.43, 6);
    expect(demo.launchAcceleration / PACE ** 2).toBeCloseTo(18, 6);
    expect(demo.grip / PACE ** 2).toBeCloseTo(18.0236, 6);
    expect(demo.slipLimit).toBeCloseTo(0.294, 6);
    expect(demo.tailOutScale).toBe(1);
  });

  // Rebalanced after playtesting (docs/m1-notes.md): the Civic is slower and the M3 and 911
  // grip better than the spec's first roster. Top speeds are closer together since the
  // small-car rebalance (docs/small-cars-notes.md).
  it('matches the roster: top speed and safe speed through a radius-10 corner', () => {
    const table = {
      'civic-type-r': { topSpeedMph: 102, safeMph: 50 },
      m3: { topSpeedMph: 113, safeMph: 51 },
      '911': { topSpeedMph: 124, safeMph: 51 },
    };
    for (const [id, expected] of Object.entries(table)) {
      const { physics } = getCar(id);
      expect(mph(physics.topSpeed), id).toBe(expected.topSpeedMph);
      // Safe speeds are rounded to the nearest mph or so.
      const safeMph = cornerSafeSpeed(1 / 10, physics.grip) * MPH_PER_UNIT_SPEED;
      expect(Math.abs(safeMph - expected.safeMph), id).toBeLessThanOrEqual(0.6);
    }
  });

  it('makes low-handling cars swing their tail out further', () => {
    const tail = (id: string) => getCar(id).physics.tailOutScale;
    // Civic handling 5, GT-R 6, M3 and 911 both 7.
    expect(tail('civic-type-r')).toBeGreaterThan(tail('gtr'));
    expect(tail('gtr')).toBeGreaterThan(tail('m3'));
    expect(tail('911')).toBe(tail('m3'));
    expect(tail('m3')).toBeGreaterThan(0);
  });
});

describe('car data', () => {
  it('has unique ids and the garage cars in order', () => {
    expect(new Set(CARS.map((c) => c.id)).size).toBe(CARS.length);
    expect(GARAGE_CARS.map((c) => c.id)).toEqual([
      'civic-type-r',
      'bus',
      'mx5',
      'ae86',
      'm3',
      'mustang',
      'supra',
      'gtr',
      'countach',
      '911',
      'f40',
    ]);
    expect(getCar(STARTER_CAR_ID).unlock).toEqual({ type: 'starter' });
    expect(getCar(DEMO_CAR_ID).inGarage).toBe(false);
  });

  it('rejects broken car files with a message naming the car', () => {
    const good = {
      id: 'x',
      name: 'X',
      shortName: 'X',
      model: 'civic',
      inGarage: true,
      stats: { speed: 5, acceleration: 5, handling: 5 },
      unlock: { type: 'starter' },
      defaultPaint: { body: '#ffffff', accent: '#000000', number: 5 },
    };
    expect(() => parseCarDefinition(good)).not.toThrow();
    expect(() => parseCarDefinition({ ...good, stats: { ...good.stats, speed: 11 } })).toThrow(
      /Car "x": stats.speed/,
    );
    expect(() => parseCarDefinition({ ...good, model: 'tractor' })).toThrow(/unknown model/);
    expect(() =>
      parseCarDefinition({ ...good, defaultPaint: { ...good.defaultPaint, number: 100 } }),
    ).toThrow(/number/);
    expect(() =>
      parseCarDefinition({ ...good, defaultPaint: { ...good.defaultPaint, body: 'red' } }),
    ).toThrow(/body/);
    expect(() => parseCarDefinition({ ...good, unlock: { type: 'buy' } })).toThrow(/coins/);
    expect(() => parseCarDefinition({ ...good, unlock: { type: 'cup' } })).toThrow(/buy/);
  });
});
