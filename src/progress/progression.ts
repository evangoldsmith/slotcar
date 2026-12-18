// The game's economy and unlock rules, read from data/progression.json: coins
// for a race (win or loss, clean laps, scaled by the rival's difficulty),
// coins for time-trial medals, and which race wins open which tracks. Plain
// functions over data, so the rules can be tested without a browser.

import progressionJson from '../../data/progression.json';
import type { Difficulty } from '../sim/ai';

export type Medal = 'bronze' | 'silver' | 'gold';
/** From the easiest medal to the hardest. */
export const MEDALS: readonly Medal[] = ['bronze', 'silver', 'gold'];
const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

/** A track's time-trial targets: the best lap needed for each medal, seconds. */
export type MedalTimes = Record<Medal, number>;

export interface TrackUnlock {
  /** The track this rule opens. */
  track: string;
  /** Win a one-player race on this track... */
  winOn: string;
  /** ...against a rival at least this hard. */
  minDifficulty: Difficulty;
}

export interface ProgressionConfig {
  startingCoins: number;
  race: {
    win: number;
    loss: number;
    /** Paid per lap driven without a deslot. */
    cleanLap: number;
    /** Multiplier on the race's coins for each rival difficulty. */
    difficulty: Record<Difficulty, number>;
  };
  /** Coins for earning each medal for the first time on a track. */
  timeTrialMedals: Record<Medal, number>;
  /** Tracks not named here are open from the start. */
  trackUnlocks: TrackUnlock[];
}

function fail(field: string, problem: string): never {
  throw new Error(`progression.json: ${field} ${problem}`);
}

function count(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    fail(field, 'must be a number of at least 0');
  }
  return value;
}

function object(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(field, 'must be an object');
  }
  return value as Record<string, unknown>;
}

function difficulty(value: unknown, field: string): Difficulty {
  const found = DIFFICULTIES.find((d) => d === value);
  if (!found) fail(field, `must be one of ${DIFFICULTIES.join(', ')}`);
  return found;
}

/** Checks the JSON's shape and returns it typed. Throws a message naming the bad field. */
export function parseProgressionConfig(json: unknown): ProgressionConfig {
  const root = object(json, 'root');
  const race = object(root.race, 'race');
  const multipliers = object(race.difficulty, 'race.difficulty');
  const medals = object(root.timeTrialMedals, 'timeTrialMedals');
  if (!Array.isArray(root.trackUnlocks)) fail('trackUnlocks', 'must be a list');
  return {
    startingCoins: count(root.startingCoins, 'startingCoins'),
    race: {
      win: count(race.win, 'race.win'),
      loss: count(race.loss, 'race.loss'),
      cleanLap: count(race.cleanLap, 'race.cleanLap'),
      difficulty: {
        easy: count(multipliers.easy, 'race.difficulty.easy'),
        normal: count(multipliers.normal, 'race.difficulty.normal'),
        hard: count(multipliers.hard, 'race.difficulty.hard'),
      },
    },
    timeTrialMedals: {
      bronze: count(medals.bronze, 'timeTrialMedals.bronze'),
      silver: count(medals.silver, 'timeTrialMedals.silver'),
      gold: count(medals.gold, 'timeTrialMedals.gold'),
    },
    trackUnlocks: root.trackUnlocks.map((entry: unknown, i) => {
      const rule = object(entry, `trackUnlocks[${i}]`);
      if (typeof rule.track !== 'string' || typeof rule.winOn !== 'string') {
        fail(`trackUnlocks[${i}]`, 'needs track and winOn ids');
      }
      return {
        track: rule.track,
        winOn: rule.winOn,
        minDifficulty: difficulty(rule.minDifficulty, `trackUnlocks[${i}].minDifficulty`),
      };
    }),
  };
}

export const PROGRESSION: ProgressionConfig = parseProgressionConfig(progressionJson);

/** Coins are paid in steps of this many. */
const COIN_STEP = 10;

export interface RaceOutcome {
  won: boolean;
  cleanLaps: number;
  difficulty: Difficulty;
}

/** Coins for a one-player race. */
export function raceCoins(outcome: RaceOutcome, config = PROGRESSION): number {
  const base =
    (outcome.won ? config.race.win : config.race.loss) + outcome.cleanLaps * config.race.cleanLap;
  const coins = base * config.race.difficulty[outcome.difficulty];
  return Math.round(coins / COIN_STEP) * COIN_STEP;
}

/** True if `difficulty` is at least `minimum`. */
export function atLeast(difficulty: Difficulty, minimum: Difficulty): boolean {
  return DIFFICULTIES.indexOf(difficulty) >= DIFFICULTIES.indexOf(minimum);
}

/** Tracks a win on `trackId` against a rival of `difficulty` opens. */
export function tracksOpenedBy(
  trackId: string,
  difficultyBeaten: Difficulty,
  config = PROGRESSION,
): string[] {
  return config.trackUnlocks
    .filter((rule) => rule.winOn === trackId && atLeast(difficultyBeaten, rule.minDifficulty))
    .map((rule) => rule.track);
}

/** The rule that opens `trackId`, or null if it is open from the start. */
export function unlockRuleFor(trackId: string, config = PROGRESSION): TrackUnlock | null {
  return config.trackUnlocks.find((rule) => rule.track === trackId) ?? null;
}

/** The best medal a lap earns, or null if it is slower than bronze. */
export function medalFor(lapTime: number, times: MedalTimes): Medal | null {
  for (const medal of [...MEDALS].reverse()) {
    if (lapTime <= times[medal]) return medal;
  }
  return null;
}

/** Medals from `earned` down that `had` didn't already include, easiest first. */
export function newMedals(had: Medal | null, earned: Medal | null): Medal[] {
  if (!earned) return [];
  const from = had ? MEDALS.indexOf(had) + 1 : 0;
  return MEDALS.slice(from, MEDALS.indexOf(earned) + 1);
}

/** Coins for a list of newly earned medals. */
export function medalCoins(medals: readonly Medal[], config = PROGRESSION): number {
  return medals.reduce((sum, medal) => sum + config.timeTrialMedals[medal], 0);
}
