// Car parts: the catalog's rules, how a build changes stats and physics, the
// +3 build limit, buying and fitting parts, and parts in the save data.

import { describe, expect, it } from 'vitest';
import { createProgress } from '../src/progress/progress';
import { migrateSave } from '../src/save/migrations';
import { newSave, type SaveData } from '../src/save/saveData';
import { carPhysics } from '../src/sim/carStats';
import { GARAGE_CARS, getCar, STARTER_CAR_ID } from '../src/sim/cars';
import {
  buildPoints,
  buildStats,
  carWithBuild,
  isBuildAllowed,
  parsePartsCatalog,
  PARTS,
  SLOT_IDS,
} from '../src/sim/parts';

const civic = getCar(STARTER_CAR_ID);
const m3 = getCar('m3');
const porsche = getCar('911');

function progressWith(coins: number, ownedCars: string[] = []) {
  const save: SaveData = {
    ...newSave(STARTER_CAR_ID, coins),
    ownedCars: [STARTER_CAR_ID, ...ownedCars],
  };
  const saved: SaveData[] = [];
  const progress = createProgress(save, (s) => saved.push(structuredClone(s)));
  return { progress, save, saved };
}

describe('parts catalog', () => {
  it('has the six slots in order, unique part ids and no free upgrades', () => {
    expect(PARTS.slots.map((s) => s.id)).toEqual([...SLOT_IDS]);
    const ids = PARTS.slots.flatMap((s) => s.parts.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(PARTS.buildPointLimit).toBe(3);
    for (const part of PARTS.slots.flatMap((s) => s.parts)) {
      const { speed, acceleration, handling } = part.effect;
      // Every part trades: something goes down, and it adds at most 2 points net.
      expect(Math.min(speed, acceleration, handling)).toBeLessThan(0);
      expect(speed + acceleration + handling).toBeLessThanOrEqual(2);
      expect(part.price).toBeGreaterThan(0);
    }
  });

  it('rejects bad data', () => {
    const good = structuredClone(PARTS);
    expect(() => parsePartsCatalog(good)).not.toThrow();
    const twice = structuredClone(PARTS) as unknown as { slots: { parts: { id: string }[] }[] };
    twice.slots[1].parts[0].id = 'street-tune';
    expect(() => parsePartsCatalog(twice)).toThrow(/used twice/);
    const missing = structuredClone(PARTS) as unknown as { slots: unknown[] };
    missing.slots.pop();
    expect(() => parsePartsCatalog(missing)).toThrow(/slots must be/);
  });
});

describe('builds', () => {
  it('adds each part to the stats and keeps them within 1 to 10', () => {
    const hotHatch = { engine: 'street-tune', gearbox: 'short-gears', weight: 'stripped-interior' };
    expect(buildStats(civic.stats, hotHatch)).toEqual({ speed: 3, acceleration: 9, handling: 6 });
    expect(buildPoints(hotHatch)).toBe(3);
    const tamed = { aero: 'big-wing', tires: 'racing-slicks' };
    expect(buildStats(porsche.stats, tamed)).toEqual({ speed: 8, acceleration: 8, handling: 10 });
    // The 911's speed is already 10: more is wasted, not over the top.
    expect(buildStats(porsche.stats, { engine: 'race-engine' }).speed).toBe(10);
  });

  it('allows at most +3 points, so a built car never passes the next stock car', () => {
    expect(isBuildAllowed({ engine: 'race-engine', suspension: 'coilovers' })).toBe(true);
    expect(
      isBuildAllowed({ engine: 'race-engine', suspension: 'coilovers', aero: 'big-wing' }),
    ).toBe(false);
    const total = (s: { speed: number; acceleration: number; handling: number }) =>
      s.speed + s.acceleration + s.handling;
    const [first, second, third] = GARAGE_CARS;
    expect(total(first.stats) + PARTS.buildPointLimit).toBeLessThan(total(second.stats));
    expect(total(second.stats) + PARTS.buildPointLimit).toBeLessThan(total(third.stats));
  });

  it('gives a built car new physics and leaves an empty build alone', () => {
    expect(carWithBuild(m3, {})).toBe(m3);
    const built = carWithBuild(m3, { gearbox: 'long-gears', nonsense: 'x' });
    expect(built.stats).toEqual({ speed: 8, acceleration: 4, handling: 7 });
    expect(built.physics).toEqual(carPhysics(built.stats));
    expect(built.physics.topSpeed).toBeGreaterThan(m3.physics.topSpeed);
    expect(built.build).toEqual({ gearbox: 'long-gears' });
    expect(built.id).toBe(m3.id);
    expect(() => carWithBuild(built, { engine: 'street-tune' })).toThrow(/already/);
  });
});

describe('buying and fitting parts', () => {
  it('buys a part for an owned car, fits it and takes the coins', () => {
    const { progress, saved } = progressWith(1000);
    expect(progress.buyPart(civic, 'engine', 'street-tune')).toBe(true);
    expect(progress.coins).toBe(400);
    expect(progress.ownsPart(civic, 'street-tune')).toBe(true);
    expect(progress.build(civic)).toEqual({ engine: 'street-tune' });
    expect(saved).toHaveLength(1);
    // Not enough coins, a part already owned, or the wrong slot: nothing happens.
    expect(progress.buyPart(civic, 'engine', 'race-engine')).toBe(false);
    expect(progress.buyPart(civic, 'engine', 'street-tune')).toBe(false);
    expect(progress.buyPart(civic, 'tires', 'street-tune')).toBe(false);
    expect(progress.coins).toBe(400);
  });

  it("won't sell parts for a car the player doesn't own", () => {
    const { progress } = progressWith(5000);
    expect(progress.buyPart(m3, 'tires', 'sport-tires')).toBe(false);
    expect(progress.coins).toBe(5000);
  });

  it('swaps owned parts for free and refuses a build over the limit', () => {
    const { progress } = progressWith(10000);
    progress.buyPart(civic, 'engine', 'street-tune');
    progress.buyPart(civic, 'engine', 'race-engine');
    expect(progress.fitPart(civic, 'engine', 'street-tune')).toBe(true);
    expect(progress.build(civic)).toEqual({ engine: 'street-tune' });
    const coins = progress.coins;
    expect(progress.fitPart(civic, 'engine', null)).toBe(true);
    expect(progress.build(civic)).toEqual({});
    expect(progress.coins).toBe(coins);
    // Race engine (+2) and coilovers (+1) are fine; the wing (+1) would make +4.
    progress.fitPart(civic, 'engine', 'race-engine');
    expect(progress.buyPart(civic, 'suspension', 'coilovers')).toBe(true);
    expect(progress.buyPart(civic, 'aero', 'big-wing')).toBe(false);
    expect(progress.fitPart(civic, 'gearbox', 'long-gears')).toBe(false); // not bought
  });

  it('keeps parts per car', () => {
    const { progress } = progressWith(10000, ['m3']);
    progress.buyPart(civic, 'tires', 'sport-tires');
    expect(progress.build(m3)).toEqual({});
    expect(progress.ownsPart(m3, 'sport-tires')).toBe(false);
  });
});

describe('parts in the save data', () => {
  it('survive a JSON round trip, and best laps keep their build', () => {
    const { progress, saved } = progressWith(2000);
    progress.buyPart(civic, 'aero', 'big-wing');
    progress.recordTrialLap(
      'pinewood-park',
      civic.id,
      16,
      { gold: 15, silver: 16.5, bronze: 17 },
      progress.build(civic),
    );
    const loaded = migrateSave(JSON.parse(JSON.stringify(saved.at(-1))), STARTER_CAR_ID, 0);
    expect(loaded.parts).toEqual({
      [civic.id]: { owned: ['big-wing'], fitted: { aero: 'big-wing' } },
    });
    expect(loaded.trialBests['pinewood-park'].build).toEqual({ aero: 'big-wing' });
  });

  it('upgrades a version 2 save with no parts', () => {
    const loaded = migrateSave(
      { version: 2, coins: 50, ownedCars: [STARTER_CAR_ID] },
      STARTER_CAR_ID,
      0,
    );
    expect(loaded.parts).toEqual({});
    expect(loaded.coins).toBe(50);
  });

  it('ignores fitted parts that were never bought or no longer exist', () => {
    const save: SaveData = {
      ...newSave(STARTER_CAR_ID, 0),
      parts: {
        [civic.id]: {
          owned: ['ballast', 'old-part'],
          fitted: { weight: 'ballast', engine: 'race-engine', aero: 'old-part' },
        },
      },
    };
    const progress = createProgress(save, () => {});
    expect(progress.build(civic)).toEqual({ weight: 'ballast' });
  });
});
