// The economy and unlock rules: race coins by result, clean laps and
// difficulty; medals and their one-time coins; tracks opened by wins; buying
// cars; and the save data surviving a round trip, bad fields and old versions.

import { describe, expect, it } from 'vitest';
import { getCar, STARTER_CAR_ID } from '../src/sim/cars';
import {
  medalFor,
  newMedals,
  PROGRESSION,
  raceCoins,
  tracksOpenedBy,
} from '../src/progress/progression';
import { createProgress } from '../src/progress/progress';
import { migrateSave } from '../src/save/migrations';
import { newSave, SAVE_VERSION, type SaveData } from '../src/save/saveData';

const times = { bronze: 20, silver: 18, gold: 17 };
const fresh = () => newSave(STARTER_CAR_ID, 0);
const progressOf = (save: SaveData) => createProgress(save, () => {});

describe('race coins', () => {
  it('pays the spec amounts on normal, scaled on easy and hard', () => {
    expect(raceCoins({ won: true, cleanLaps: 5, difficulty: 'normal' })).toBe(650);
    expect(raceCoins({ won: false, cleanLaps: 2, difficulty: 'normal' })).toBe(250);
    expect(raceCoins({ won: true, cleanLaps: 5, difficulty: 'easy' })).toBe(390);
    expect(raceCoins({ won: true, cleanLaps: 5, difficulty: 'hard' })).toBe(980);
  });
});

describe('track unlocks', () => {
  it('opens Summit with a Pinewood win on normal or hard, and Harbor with a Summit win', () => {
    expect(tracksOpenedBy('pinewood-park', 'easy')).toEqual([]);
    expect(tracksOpenedBy('pinewood-park', 'normal')).toEqual(['summit-hill-climb']);
    expect(tracksOpenedBy('pinewood-park', 'hard')).toEqual(['summit-hill-climb']);
    expect(tracksOpenedBy('summit-hill-climb', 'normal')).toEqual(['harbor-street-circuit']);
  });

  it('starts with only Pinewood open and remembers opened tracks', () => {
    const save = fresh();
    const progress = progressOf(save);
    expect(progress.isTrackOpen('pinewood-park')).toBe(true);
    expect(progress.isTrackOpen('summit-hill-climb')).toBe(false);
    expect(
      progress.recordRace('pinewood-park', {
        won: false,
        cleanLaps: 5,
        difficulty: 'hard',
        carClass: 'B',
      }),
    ).toEqual({
      coins: 600,
      openedTracks: [],
      stageWin: false,
      openedClasses: [],
      newBestLap: false,
    });
    const win = progress.recordRace('pinewood-park', {
      won: true,
      cleanLaps: 5,
      difficulty: 'normal',
      carClass: 'B',
    });
    expect(win.openedTracks).toEqual(['summit-hill-climb']);
    expect(progress.isTrackOpen('summit-hill-climb')).toBe(true);
    // A second win opens nothing new.
    expect(
      progress.recordRace('pinewood-park', {
        won: true,
        cleanLaps: 0,
        difficulty: 'normal',
        carClass: 'B',
      }).openedTracks,
    ).toEqual([]);
    expect(save.coins).toBe(600 + 650 + 400);
  });
});

describe('time-trial medals', () => {
  it('finds the best medal a lap earns', () => {
    expect(medalFor(21, times)).toBeNull();
    expect(medalFor(20, times)).toBe('bronze');
    expect(medalFor(17.5, times)).toBe('silver');
    expect(medalFor(16, times)).toBe('gold');
  });

  it('lists only medals not held yet', () => {
    expect(newMedals(null, 'silver')).toEqual(['bronze', 'silver']);
    expect(newMedals('silver', 'gold')).toEqual(['gold']);
    expect(newMedals('gold', 'silver')).toEqual([]);
    expect(newMedals('bronze', null)).toEqual([]);
  });

  it('pays each medal once per track', () => {
    const progress = progressOf(fresh());
    const { bronze, silver, gold } = PROGRESSION.timeTrialMedals;
    expect(progress.recordTrialLap('pinewood-park', 'civic-type-r', 19, times)).toEqual({
      newBest: true,
      medals: ['bronze'],
      coins: bronze,
    });
    expect(progress.recordTrialLap('pinewood-park', 'civic-type-r', 19.5, times)).toEqual({
      newBest: false,
      medals: [],
      coins: 0,
    });
    expect(progress.recordTrialLap('pinewood-park', 'm3', 16.9, times)).toEqual({
      newBest: true,
      medals: ['silver', 'gold'],
      coins: silver + gold,
    });
    expect(progress.medal('pinewood-park')).toBe('gold');
    expect(progress.trialBest('pinewood-park')).toBe(16.9);
    expect(progress.coins).toBe(bronze + silver + gold);
  });
});

describe('cars', () => {
  it('owns the starter and buys others only with enough coins', () => {
    const save = fresh();
    const progress = progressOf(save);
    const m3 = getCar('m3');
    expect(progress.ownsCar(getCar(STARTER_CAR_ID))).toBe(true);
    expect(progress.ownsCar(m3)).toBe(false);
    expect(progress.price(m3)).toBe(2000);
    expect(progress.buyCar(m3)).toBe(false);
    save.coins = 2100;
    // The M3 is class A, which opens once the class B stage is won.
    expect(progress.buyCar(m3)).toBe(false);
    save.classWins.B = ['pinewood-park', 'summit-hill-climb', 'harbor-street-circuit'];
    expect(progress.buyCar(m3)).toBe(true);
    expect(progress.coins).toBe(100);
    expect(progress.ownsCar(m3)).toBe(true);
    expect(progress.buyCar(m3)).toBe(false);
  });
});

describe('save data', () => {
  it('survives a JSON round trip and saves on every change', () => {
    const saved: string[] = [];
    const progress = createProgress(fresh(), (s) => saved.push(JSON.stringify(s)));
    progress.recordRace('pinewood-park', {
      won: true,
      cleanLaps: 3,
      difficulty: 'normal',
      carClass: 'B',
    });
    progress.setPaint(getCar('m3'), { body: '#ff4d4d', accent: '#1d2433', number: 7 });
    expect(saved).toHaveLength(2);
    const loaded = migrateSave(JSON.parse(saved[1]), STARTER_CAR_ID, 0);
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.coins).toBe(550);
    expect(loaded.openedTracks).toEqual(['summit-hill-climb']);
    expect(loaded.paints.m3).toEqual({ body: '#ff4d4d', accent: '#1d2433', number: 7 });
  });

  it('starts fresh from nothing, garbage or an unknown old version', () => {
    for (const stored of [null, 'oops', [1, 2], { version: -3, coins: 999 }]) {
      expect(migrateSave(stored, STARTER_CAR_ID, 0)).toEqual(fresh());
    }
  });

  it('upgrades a version 3 save with no class stage won yet', () => {
    const loaded = migrateSave(
      { version: 3, coins: 900, ownedCars: [STARTER_CAR_ID, 'm3'], parts: {} },
      STARTER_CAR_ID,
      0,
    );
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.ownedCars).toEqual([STARTER_CAR_ID, 'm3']);
    expect(loaded.classWins).toEqual({});
  });

  it('upgrades a version 4 save with no race best laps yet', () => {
    const loaded = migrateSave(
      { version: 4, coins: 50, classWins: { B: ['pinewood-park'] } },
      STARTER_CAR_ID,
      0,
    );
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.classWins).toEqual({ B: ['pinewood-park'] });
    expect(loaded.raceBests).toEqual({});
  });

  it('upgrades a version 5 save with no cups raced yet', () => {
    const loaded = migrateSave(
      { version: 5, coins: 70, raceBests: { 'pinewood-park': 15.2 } },
      STARTER_CAR_ID,
      0,
    );
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.cups).toEqual({});
  });

  it('clears best laps from before the cars slowed down, and keeps the rest', () => {
    const loaded = migrateSave(
      {
        version: 6,
        coins: 70,
        medals: { 'pinewood-park': 'gold' },
        raceBests: { 'pinewood-park': 15.2 },
        trialBests: { 'pinewood-park': { carId: 'm3', lapTime: 15.2 } },
      },
      STARTER_CAR_ID,
      0,
    );
    expect(loaded.raceBests).toEqual({});
    expect(loaded.trialBests).toEqual({});
    expect(loaded.medals).toEqual({ 'pinewood-park': 'gold' });
    expect(loaded.coins).toBe(70);
  });

  it('keeps the best race lap per track and says when it is beaten', () => {
    const progress = createProgress(newSave(STARTER_CAR_ID, 0), () => {});
    const race = (bestLap: number | null) =>
      progress.recordRace('pinewood-park', {
        won: true,
        cleanLaps: 0,
        difficulty: 'normal',
        carClass: 'B',
        bestLap,
      }).newBestLap;
    // The first lap sets the record without calling it new; then only a faster one is.
    expect(race(14.2)).toBe(false);
    expect(race(14.5)).toBe(false);
    expect(race(null)).toBe(false);
    expect(race(13.9)).toBe(true);
  });

  it('carries an M2 from a version 1 save over to the M3', () => {
    const paint = { body: '#ff4d4d', accent: '#1d2433', number: 7 };
    const loaded = migrateSave(
      {
        version: 1,
        coins: 300,
        ownedCars: [STARTER_CAR_ID, 'm2'],
        trialBests: { 'pinewood-park': { carId: 'm2', lapTime: 15.2 } },
        paints: { m2: paint },
      },
      STARTER_CAR_ID,
      0,
    );
    expect(loaded.coins).toBe(300);
    expect(loaded.ownedCars).toEqual([STARTER_CAR_ID, 'm3']);
    expect(loaded.paints).toEqual({ m3: paint });
  });

  it('keeps good fields and drops bad ones', () => {
    const loaded = migrateSave(
      {
        version: SAVE_VERSION,
        coins: -5,
        ownedCars: ['m3', 42],
        medals: { 'pinewood-park': 'gold', 'summit-hill-climb': 'platinum' },
        trialBests: { 'pinewood-park': { carId: 'm3', lapTime: 15.2 }, x: { lapTime: 'fast' } },
        paints: { m3: { body: 'red', accent: '#000000', number: 7 } },
      },
      STARTER_CAR_ID,
      0,
    );
    expect(loaded.coins).toBe(0);
    expect(loaded.ownedCars).toEqual([STARTER_CAR_ID, 'm3']);
    expect(loaded.medals).toEqual({ 'pinewood-park': 'gold' });
    expect(loaded.trialBests).toEqual({
      'pinewood-park': { carId: 'm3', lapTime: 15.2, build: {} },
    });
    expect(loaded.paints).toEqual({});
  });
});

describe('class stages', () => {
  const win = (carClass: 'B' | 'A' | 'S', difficulty: 'easy' | 'normal' | 'hard' = 'normal') => ({
    won: true,
    cleanLaps: 0,
    difficulty,
    carClass,
  });

  it('opens class A for purchase once every track is won in class B on Normal or Hard', () => {
    const progress = progressOf(fresh());
    expect(progress.isClassOpen('B')).toBe(true);
    expect(progress.isClassOpen('A')).toBe(false);
    // Easy wins and losses don't count.
    expect(progress.recordRace('pinewood-park', win('B', 'easy')).stageWin).toBe(false);
    expect(progress.recordRace('pinewood-park', win('B')).stageWin).toBe(true);
    expect(progress.recordRace('pinewood-park', win('B')).stageWin).toBe(false);
    progress.recordRace('summit-hill-climb', win('B'));
    expect(progress.stage('B')).toEqual({
      won: ['pinewood-park', 'summit-hill-climb'],
      tracks: ['pinewood-park', 'summit-hill-climb', 'harbor-street-circuit'],
      done: false,
    });
    expect(progress.recordRace('harbor-street-circuit', win('B')).openedClasses).toEqual(['A']);
    expect(progress.isClassOpen('A')).toBe(true);
    expect(progress.isClassOpen('S')).toBe(false);
  });

  it('counts wins for the class the car raced in, so a built-up car can open a higher class', () => {
    const progress = progressOf(fresh());
    for (const track of ['pinewood-park', 'summit-hill-climb', 'harbor-street-circuit']) {
      progress.recordRace(track, win('A'));
    }
    expect(progress.stage('B').done).toBe(false);
    expect(progress.isClassOpen('S')).toBe(true);
    // Class A stays shut until class B's stage, or a higher one, is won: here A's is.
    expect(progress.isClassOpen('A')).toBe(true);
  });

  it('keeps an S car off sale until class A is beaten', () => {
    const save = fresh();
    const progress = progressOf(save);
    save.coins = 100000;
    expect(progress.buyCar(getCar('f40'))).toBe(false);
    save.classWins.A = ['pinewood-park', 'summit-hill-climb', 'harbor-street-circuit'];
    expect(progress.buyCar(getCar('f40'))).toBe(true);
  });
});

describe('the path from the Civic to the 911', () => {
  it('lets a new player win the class stages and buy the M3 and then the 911 from race coins', () => {
    const progress = progressOf(fresh());
    const m3 = getCar('m3');
    const porsche = getCar('911');
    const tracks = ['pinewood-park', 'summit-hill-climb', 'harbor-street-circuit'];
    // A new player who wins on Normal with three clean laps and loses every fourth race,
    // going round the tracks in their best car.
    const races: number[] = [];
    let race = 0;
    for (const [car, carClass] of [
      [m3, 'B'],
      [porsche, 'A'],
    ] as const) {
      while (!progress.buyCar(car)) {
        race++;
        progress.recordRace(tracks[race % tracks.length], {
          won: race % 4 !== 0,
          cleanLaps: 3,
          difficulty: 'normal',
          carClass,
        });
        expect(race).toBeLessThan(60);
      }
      races.push(race);
    }
    expect(progress.ownsCar(m3) && progress.ownsCar(porsche)).toBe(true);
    // About 1.5 minutes a race: the M3 after 5 races, the 911 after 17.
    expect(races).toEqual([5, 17]);
  });
});
