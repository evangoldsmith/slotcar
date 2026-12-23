// The cup sim: the cups data, the seeded field, headless AI races, the
// bracket's rounds and the placings with their best-lap tie-break.

import { describe, expect, it } from 'vitest';
import { GARAGE_CARS, getCar } from '../src/sim/cars';
import { classOf, findClass } from '../src/sim/carClass';
import { runAiMatch, type MatchSide } from '../src/sim/cup/aiMatch';
import {
  createCupRun,
  currentRound,
  driver,
  isComplete,
  pendingAiMatches,
  placings,
  playerMatch,
  playerOut,
  playerPlacing,
  recordMatch,
  roundMatches,
  runNextAiMatch,
  type CupRun,
} from '../src/sim/cup/bracket';
import {
  CUP_CONFIG,
  CUPS,
  cupCoins,
  cupPoints,
  findCup,
  parseCupConfig,
  PLAYER_SEED,
} from '../src/sim/cup/cups';
import { rivalCarOn, rivalSkill } from '../src/sim/cup/field';
import { findTrack } from '../src/sim/tracks';
import { createProgress } from '../src/progress/progress';
import { newSave } from '../src/save/saveData';
import { STARTER_CAR_ID } from '../src/sim/cars';

const player = { car: getCar('m3'), paint: getCar('m3').defaultPaint };
const newRun = (seed = 7): CupRun =>
  createCupRun(findCup('pinecone'), classOf(player.car).id, seed, player, GARAGE_CARS);

const side = (raceTime: number, bestLap: number): MatchSide => ({ raceTime, bestLap, deslots: 0 });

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

  it('pays points and coins by place, scaled by class', () => {
    expect([1, 2, 3, 4, 5, 8].map((p) => cupPoints(p))).toEqual([10, 7, 5, 5, 2, 2]);
    expect(cupCoins(1, 'B')).toBe(1600);
    expect(cupCoins(1, 'A')).toBe(2400);
    expect(cupCoins(8, 'S')).toBe(600);
  });

  it('rejects a cup on an unknown track', () => {
    const bad = JSON.parse(JSON.stringify({ ...CUP_CONFIG, cups: [{ ...CUPS[0] }] }));
    bad.cups[0].tracks = ['nowhere', 'pinewood-park', 'pinewood-park'];
    expect(() => parseCupConfig(bad)).toThrow(/tracks/);
  });
});

describe('the field', () => {
  it('puts the player at seed 5 among seven named rivals', () => {
    const run = newRun();
    expect(run.drivers).toHaveLength(8);
    expect(driver(run, PLAYER_SEED).isPlayer).toBe(true);
    const rivals = run.drivers.filter((d) => !d.isPlayer);
    expect(new Set(rivals.map((d) => d.name)).size).toBe(7);
    expect(rivals.map((d) => d.stars)).toEqual(CUP_CONFIG.seedStars);
    expect(new Set(run.drivers.map((d) => d.paint.number)).size).toBe(8);
  });

  it('is the same for the same seed and new for another', () => {
    expect(newRun(3).drivers.map((d) => d.name)).toEqual(newRun(3).drivers.map((d) => d.name));
    expect(newRun(3).drivers.map((d) => d.name)).not.toEqual(newRun(4).drivers.map((d) => d.name));
  });

  it('gives rivals a car near the class pace car on each track, and a skill set by stars', () => {
    const run = newRun();
    const top = driver(run, 1);
    const last = driver(run, 8);
    const track = findTrack('pinewood-park');
    const car = rivalCarOn(top, run.classId, track.id);
    const pace = findClass(run.classId).paceCar;
    for (const key of ['speed', 'acceleration', 'handling'] as const) {
      expect(Math.abs(car.stats[key] - pace[key])).toBeLessThanOrEqual(1);
    }
    expect(rivalSkill(top, track)).toBeGreaterThan(rivalSkill(last, track));
    if (track.kind === 'path') {
      expect(rivalSkill(last, track)).toBeGreaterThanOrEqual(track.data.cupSkill.low);
    }
  });
});

describe('headless AI races', () => {
  it('replay exactly from their seed', () => {
    const run = newRun();
    const track = findTrack('pinewood-park');
    const entry = (seed: number) => ({
      car: rivalCarOn(driver(run, seed), run.classId, track.id),
      skill: rivalSkill(driver(run, seed), track),
      personality: 'aggressive' as const,
    });
    const one = runAiMatch(track, 2, entry(1), entry(8), 99);
    const two = runAiMatch(track, 2, entry(1), entry(8), 99);
    expect(one).toEqual(two);
    expect(Number.isFinite(one.sides[0].raceTime)).toBe(true);
    expect(Number.isFinite(one.sides[1].bestLap)).toBe(true);
  });
});

describe('the bracket', () => {
  it('draws 1v8, 2v7, 3v6 and 4v5, with the player (seed 5) in lane 1', () => {
    const run = newRun();
    expect(run.matches.map((m) => [m.a, m.b])).toEqual([
      [1, 8],
      [2, 7],
      [3, 6],
      [5, 4],
    ]);
    expect(playerMatch(run)?.round).toBe(0);
  });

  it('runs a whole cup the player wins, placing all 8', () => {
    const run = newRun();
    for (let round = 0; round < 3; round++) {
      while (runNextAiMatch(run));
      const mine = playerMatch(run);
      expect(mine?.round).toBe(round);
      if (!mine) return;
      // The player keeps lane 1, so is always `a`.
      expect(mine.a).toBe(PLAYER_SEED);
      recordMatch(run, mine, side(60, 11), side(61, 11.5));
    }
    while (runNextAiMatch(run));
    expect(isComplete(run)).toBe(true);
    expect(playerPlacing(run)?.place).toBe(1);
    expect(placings(run).map((p) => p.place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(placings(run).reduce((sum, p) => sum + p.points, 0)).toBe(35);
  });

  it('knocks the player out on a loss and ties go to the faster best lap', () => {
    const run = newRun();
    const mine = playerMatch(run);
    if (!mine) throw new Error('no race');
    // Lose, but with a best lap faster than any AI driver's.
    recordMatch(run, mine, side(70, 1), side(69, 12));
    expect(playerOut(run)).toBe(true);
    expect(playerMatch(run)).toBeNull();
    expect(playerPlacing(run)).toBeNull();
    while (runNextAiMatch(run));
    expect(pendingAiMatches(run)).toHaveLength(0);
    expect(currentRound(run)).toBe(2);
    expect(roundMatches(run, 2)[0].result).not.toBeNull();
    expect(playerPlacing(run)?.place).toBe(5);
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
    expect(third).toMatchObject({ coins: 600, points: 5, newBest: true, openedLevels: [] });
    expect(progress.cupBest('pinecone', 'B')).toBe(3);
    expect(progress.recordCup('pinecone', 'B', 6).newBest).toBe(false);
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
});
