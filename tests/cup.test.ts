// The cup: its data, the field of four, the points table with its tie-break,
// what the last race can do for the player, and the cup progress that is saved.

import { describe, expect, it } from 'vitest';
import { createProgress } from '../src/progress/progress';
import { migrateSave } from '../src/save/migrations';
import { newSave } from '../src/save/saveData';
import { classOf, findClass } from '../src/sim/carClass';
import { GARAGE_CARS, getCar, STARTER_CAR_ID } from '../src/sim/cars';
import {
  createCupRun,
  isOver,
  lastRaceStakes,
  PLAYER,
  standingOf,
  standings,
  withResult,
  type CupRun,
} from '../src/sim/cup/cupRun';
import {
  CUP_CONFIG,
  CUPS,
  cupCoins,
  findCup,
  parseCupConfig,
  racePoints,
} from '../src/sim/cup/cups';
import { rivalCarOn, rivalSkill } from '../src/sim/cup/field';
import { findTrack } from '../src/sim/tracks';
import { cupEndLine, nextRaceLine } from '../src/ui/cup/cupWords';

const player = { car: getCar('m3'), paint: getCar('m3').defaultPaint };
const newRun = (seed = 7): CupRun =>
  createCupRun(findCup('pinecone'), classOf(player.car).id, seed, player, GARAGE_CARS);
/** A run after these finishing orders; driver 0 is the player. */
const after = (...orders: number[][]): CupRun => orders.reduce(withResult, newRun());

describe('cups data', () => {
  it('has two cups of three tracks, the second opened by the first', () => {
    expect(CUPS.map((c) => c.id)).toEqual(['pinecone', 'carousel']);
    expect(findCup('carousel').opensAfter).toBe('pinecone');
    expect(findCup('pinecone').tracks).toEqual([
      'pinewood-park',
      'summit-hill-climb',
      'harbor-street-circuit',
    ]);
  });

  it('pays points per race and coins per cup by place, coins scaled by class', () => {
    expect([1, 2, 3, 4].map((p) => racePoints(p))).toEqual([10, 6, 3, 1]);
    expect(cupCoins(1, 'B')).toBe(1600);
    expect(cupCoins(1, 'A')).toBe(2400);
    expect(cupCoins(4, 'S')).toBe(600);
  });

  it('rejects a cup on an unknown track', () => {
    const bad = JSON.parse(JSON.stringify({ ...CUP_CONFIG, cups: [{ ...CUPS[0] }] }));
    bad.cups[0].tracks = ['nowhere', 'pinewood-park', 'pinewood-park'];
    expect(() => parseCupConfig(bad)).toThrow(/tracks/);
  });
});

describe('the field', () => {
  it('is the player and three named rivals, each with their own paint and number', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { drivers } = newRun(seed);
      expect(drivers).toHaveLength(4);
      expect(drivers.map((d) => d.isPlayer)).toEqual([true, false, false, false]);
      expect(drivers.slice(1).map((d) => d.stars)).toEqual(CUP_CONFIG.rivalStars);
      for (const pick of [
        drivers.map((d) => d.name),
        drivers.map((d) => d.paint.body),
        drivers.map((d) => d.paint.number),
      ]) {
        expect(new Set<string | number>(pick).size).toBe(4);
      }
    }
  });

  it('is the same for the same seed and new for another', () => {
    expect(newRun(3).drivers).toEqual(newRun(3).drivers);
    expect(newRun(3).drivers.map((d) => d.name)).not.toEqual(newRun(4).drivers.map((d) => d.name));
  });

  it('gives rivals a car near the class pace car on each track, and a skill set by stars', () => {
    const run = newRun();
    const [, best, , weakest] = run.drivers;
    const track = findTrack('pinewood-park');
    const car = rivalCarOn(best, run.classId, track.id);
    const pace = findClass(run.classId).paceCar;
    for (const key of ['speed', 'acceleration', 'handling'] as const) {
      expect(Math.abs(car.stats[key] - pace[key])).toBeLessThanOrEqual(1);
    }
    expect(rivalSkill(best, track)).toBeGreaterThan(rivalSkill(weakest, track));
  });
});

describe('the points table', () => {
  it('adds up three races with the same four drivers', () => {
    const run = after([1, 0, 2, 3], [0, 2, 1, 3], [0, 1, 3, 2]);
    expect(isOver(run)).toBe(true);
    expect(standings(run).map((s) => [s.driver, s.place, s.total])).toEqual([
      [0, 1, 26],
      [1, 2, 19],
      [2, 3, 10],
      [3, 4, 5],
    ]);
    expect(standingOf(run, PLAYER).perRace).toEqual([6, 10, 10]);
    expect(standingOf(run, PLAYER, 1)).toMatchObject({ place: 2, total: 6 });
    expect(() => withResult(run, [0, 1, 2, 3])).toThrow(/no races left/);
  });

  it('breaks a tie by who finished higher in the latest race', () => {
    expect(standings(after([0, 1, 2, 3], [1, 0, 2, 3])).map((s) => s.driver)).toEqual([1, 0, 2, 3]);
    expect(standings(after([1, 0, 2, 3], [0, 1, 2, 3])).map((s) => s.driver)).toEqual([0, 1, 2, 3]);
  });

  it('refuses a race without every driver in it once', () => {
    expect(() => withResult(newRun(), [0, 1, 2])).toThrow();
    expect(() => withResult(newRun(), [0, 0, 1, 2])).toThrow();
  });
});

describe('what the last race can do', () => {
  const stakes = (...orders: number[][]) => lastRaceStakes(after(...orders));

  it('is only known with one race left', () => {
    expect(stakes([0, 1, 2, 3])).toBeNull();
    expect(stakes([0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3])).toBeNull();
  });

  it('finds the lowest place that is sure to win the cup', () => {
    // 20 points against 12: third is 23, and the rival can only reach 22.
    expect(stakes([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ safePlace: 3, bestPossible: 1 });
    // 20 against 9 each: even last (21) is safe.
    expect(stakes([0, 1, 2, 3], [0, 2, 1, 3])).toEqual({ safePlace: 4, bestPossible: 1 });
    // 16 against 13: second (22) loses to a rival's win (23).
    expect(stakes([1, 0, 2, 3], [0, 2, 1, 3])).toEqual({ safePlace: 1, bestPossible: 1 });
  });

  it('knows when a win is not enough by itself, or the cup is gone', () => {
    // 4 against 16.
    expect(stakes([1, 2, 0, 3], [1, 2, 3, 0])?.safePlace).toBeNull();
    // 2 against 20.
    expect(stakes([1, 2, 3, 0], [1, 2, 3, 0])?.bestPossible).toBeGreaterThan(1);
  });
});

describe('the lines about the points', () => {
  it('says who leads and what it takes', () => {
    const name = (driver: number) => newRun().drivers[driver].name;
    expect(nextRaceLine(after([0, 1, 2, 3]))).toBe('You lead by 4 points. 2 races to go.');
    expect(nextRaceLine(after([1, 0, 2, 3], [0, 2, 1, 3]))).toBe(
      'You lead by 3 points. Win this one and the cup is yours.',
    );
    expect(nextRaceLine(after([0, 1, 2, 3], [0, 1, 2, 3]))).toBe(
      'You lead by 8 points. Finish 3rd or better and the cup is yours.',
    );
    expect(nextRaceLine(after([1, 2, 3, 0], [1, 2, 3, 0]))).toMatch(
      new RegExp(`^You are 18 points behind ${name(1)}\\. The cup is out of reach`),
    );
  });

  it('sums up the finished cup', () => {
    const { drivers } = newRun();
    expect(cupEndLine(after([1, 0, 2, 3], [0, 2, 1, 3], [0, 1, 3, 2]))).toBe(
      'You won the cup by 7 points',
    );
    expect(cupEndLine(after([1, 0, 2, 3], [0, 2, 1, 3], [1, 0, 2, 3]))).toBe(
      `One point short of ${drivers[1].name}`,
    );
  });
});

describe('cup progress', () => {
  const fresh = () => createProgress(newSave(STARTER_CAR_ID, 0), () => {});

  it('opens Pinecone B from the start and the rest by winning', () => {
    const progress = fresh();
    expect(progress.isCupOpen('pinecone', 'B')).toBe(true);
    expect(progress.isCupOpen('pinecone', 'A')).toBe(false);
    expect(progress.isCupOpen('carousel', 'B')).toBe(false);
    expect(progress.cupLock('carousel', 'B')).toBe('Win Pinecone Cup B');
    expect(progress.cupLock('pinecone', 'S')).toBe('Win Pinecone Cup A');
  });

  it('pays a place, keeps the best, and a win opens levels and the cup tracks', () => {
    const progress = fresh();
    const third = progress.recordCup('pinecone', 'B', 3);
    expect(third).toMatchObject({ coins: 600, newBest: true, openedLevels: [] });
    expect(progress.recordCup('pinecone', 'B', 4).newBest).toBe(false);
    expect(progress.cupBest('pinecone', 'B')).toBe(3);
    const win = progress.recordCup('pinecone', 'B', 1);
    expect(win.openedLevels).toEqual([
      { cupId: 'pinecone', classId: 'A' },
      { cupId: 'carousel', classId: 'B' },
    ]);
    expect(win.openedTracks).toEqual(['summit-hill-climb', 'harbor-street-circuit']);
    expect(progress.isTrackOpen('harbor-street-circuit')).toBe(true);
    expect(progress.isCupOpen('carousel', 'B')).toBe(true);
    expect(progress.coins).toBe(600 + 300 + 1600);
    // Winning again opens nothing new.
    expect(progress.recordCup('pinecone', 'B', 1).openedLevels).toEqual([]);
  });

  it('keeps wins from the eight-driver cups and turns low places into last', () => {
    const old = { version: 7, cups: { 'pinecone/B': 1, 'pinecone/A': 3, 'carousel/B': 7 } };
    expect(migrateSave(old, STARTER_CAR_ID, 0).cups).toEqual({
      'pinecone/B': 1,
      'pinecone/A': 3,
      'carousel/B': 4,
    });
  });
});
