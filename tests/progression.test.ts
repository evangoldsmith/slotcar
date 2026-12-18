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
      progress.recordRace('pinewood-park', { won: false, cleanLaps: 5, difficulty: 'hard' }),
    ).toEqual({ coins: 600, openedTracks: [] });
    const win = progress.recordRace('pinewood-park', {
      won: true,
      cleanLaps: 5,
      difficulty: 'normal',
    });
    expect(win.openedTracks).toEqual(['summit-hill-climb']);
    expect(progress.isTrackOpen('summit-hill-climb')).toBe(true);
    // A second win opens nothing new.
    expect(
      progress.recordRace('pinewood-park', { won: true, cleanLaps: 0, difficulty: 'normal' })
        .openedTracks,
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
    progress.recordRace('pinewood-park', { won: true, cleanLaps: 3, difficulty: 'normal' });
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
    expect(loaded.trialBests).toEqual({
      'pinewood-park': { carId: 'm3', lapTime: 15.2, build: {} },
    });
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

describe('the path from the Civic to the 911', () => {
  it('lets a new player buy the M3 and then the 911 from race coins', () => {
    const progress = progressOf(fresh());
    const m3 = getCar('m3');
    const porsche = getCar('911');
    // A new player who wins on Normal with three clean laps, and loses every third race.
    const races: number[] = [];
    let race = 0;
    for (const car of [m3, porsche]) {
      while (!progress.buyCar(car)) {
        race++;
        progress.recordRace('pinewood-park', {
          won: race % 3 !== 0,
          cleanLaps: 3,
          difficulty: 'normal',
        });
        expect(race).toBeLessThan(40);
      }
      races.push(race);
    }
    expect(progress.ownsCar(m3) && progress.ownsCar(porsche)).toBe(true);
    // Five-lap races at Pinewood (about 1.5 minutes each): the M3 after 5, the 911 after 15.
    expect(races).toEqual([5, 15]);
  });
});
