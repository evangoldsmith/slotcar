// One run through a cup: the field of 8, the knockout bracket and the
// placings. Seeds meet 1v8, 2v7, 3v6 and 4v5 in the quarter-finals; the
// winners of the first two meet in one semi-final and the other two in the
// other, and the semi winners race the final. Each round is on its own track.
// The player's races come in from real races; every other race is run here
// with no one watching (aiMatch.ts). Losers are placed by the round they went
// out in, then by their best lap in that round (all on the same track):
// final loser 2nd, semi losers 3rd and 4th, quarter losers 5th to 8th.

import type { CarClassId } from '../carClass';
import type { CarDefinition } from '../carStats';
import { deriveSeed } from '../rng';
import { findTrack } from '../tracks';
import { runAiMatch, type MatchSide } from './aiMatch';
import {
  CUP_CONFIG,
  cupPoints,
  PLAYER_SEED,
  ROUNDS,
  type CupConfig,
  type CupDefinition,
} from './cups';
import { createField, rivalCarOn, rivalSkill, type CupDriver, type PlayerEntry } from './field';

/** Quarter-final pairs by seed; each pair of pairs feeds one semi-final. */
const QUARTER_FINALS: readonly (readonly [number, number])[] = [
  [1, 8],
  [2, 7],
  [3, 6],
  [4, 5],
];
/** Random streams for the bracket's races start here, one per match. */
const MATCH_STREAM = 100;

export const ROUND_NAMES = ['Quarter-final', 'Semi-final', 'Final'] as const;

export interface MatchResult {
  /** The winner's seed. */
  winner: number;
  a: MatchSide;
  b: MatchSide;
}

export interface CupMatch {
  /** 0 quarter-final, 1 semi-final, 2 final. */
  round: number;
  /** Seeds: `a` starts in lane 1 (the player always does). */
  a: number;
  b: number;
  result: MatchResult | null;
}

export interface CupRun {
  cupId: string;
  classId: CarClassId;
  /** Seed for the field and every race the bracket runs itself. */
  seed: number;
  laps: number;
  /** Track ids for each round. */
  tracks: readonly string[];
  /** By seed, 1 to 8. */
  drivers: CupDriver[];
  /** In bracket order, round by round; later rounds appear as earlier ones finish. */
  matches: CupMatch[];
}

export interface Placing {
  seed: number;
  /** 1 to 8. */
  place: number;
  points: number;
  /** The round the driver went out in, or null for the winner. */
  outIn: number | null;
  /** Best lap in the round they went out in (the final for the top two), seconds. */
  bestLap: number;
}

export function createCupRun(
  cup: CupDefinition,
  classId: CarClassId,
  seed: number,
  player: PlayerEntry,
  looks: readonly CarDefinition[],
  config: CupConfig = CUP_CONFIG,
): CupRun {
  return {
    cupId: cup.id,
    classId,
    seed,
    laps: config.laps,
    tracks: cup.tracks,
    drivers: createField(seed, classId, player, looks, config),
    // The player keeps lane 1, so is always `a`.
    matches: QUARTER_FINALS.map(([a, b]) =>
      b === PLAYER_SEED ? { round: 0, a: b, b: a, result: null } : { round: 0, a, b, result: null },
    ),
  };
}

export function driver(run: CupRun, seed: number): CupDriver {
  return run.drivers[seed - 1];
}

export const playerSeed = (run: CupRun) => run.drivers.find((d) => d.isPlayer)?.seed ?? 0;

const hasPlayer = (run: CupRun, match: CupMatch) =>
  match.a === playerSeed(run) || match.b === playerSeed(run);

export function roundMatches(run: CupRun, round: number): CupMatch[] {
  return run.matches.filter((m) => m.round === round);
}

/** The latest round with matches drawn. */
export function currentRound(run: CupRun): number {
  return Math.max(...run.matches.map((m) => m.round));
}

/** The player's next race, or null once they are out or the cup is over. */
export function playerMatch(run: CupRun): CupMatch | null {
  return run.matches.find((m) => m.result === null && hasPlayer(run, m)) ?? null;
}

/** True once the player has lost a race. */
export function playerOut(run: CupRun): boolean {
  return run.matches.some(
    (m) => m.result !== null && hasPlayer(run, m) && m.result.winner !== playerSeed(run),
  );
}

export function isComplete(run: CupRun): boolean {
  return run.matches.some((m) => m.round === ROUNDS - 1 && m.result !== null);
}

/** The other seed in a match. */
export const opponentOf = (match: CupMatch, seed: number) => (match.a === seed ? match.b : match.a);

/** Races drawn but not run that the player is not in. */
export function pendingAiMatches(run: CupRun): CupMatch[] {
  return run.matches.filter((m) => m.result === null && !hasPlayer(run, m));
}

/** Draws the next round once every race in the current one is run. */
function drawNextRound(run: CupRun): void {
  const round = currentRound(run);
  const matches = roundMatches(run, round);
  if (round >= ROUNDS - 1 || matches.some((m) => m.result === null)) return;
  for (let i = 0; i < matches.length; i += 2) {
    const a = matches[i].result?.winner ?? 0;
    const b = matches[i + 1].result?.winner ?? 0;
    // The player keeps lane 1; otherwise the better seed has it.
    const playerFirst = b === playerSeed(run) || (a !== playerSeed(run) && b < a);
    run.matches.push({
      round: round + 1,
      a: playerFirst ? b : a,
      b: playerFirst ? a : b,
      result: null,
    });
  }
}

/** Records a race's result, `a` and `b` as in the match, and draws the next round when due. */
export function recordMatch(run: CupRun, match: CupMatch, a: MatchSide, b: MatchSide): void {
  const aWon = a.raceTime <= b.raceTime;
  match.result = { winner: aWon ? match.a : match.b, a, b };
  drawNextRound(run);
}

/** The cars and skills two drivers race with on a round's track. */
function entrant(run: CupRun, seed: number, round: number) {
  const track = findTrack(run.tracks[round]);
  const who = driver(run, seed);
  return {
    car: rivalCarOn(who, run.classId, track.id),
    skill: rivalSkill(who, track),
    personality: who.personality,
  };
}

/** Runs one race the player is not in. Returns false if there is none to run. */
export function runNextAiMatch(run: CupRun): boolean {
  const match = pendingAiMatches(run)[0];
  if (!match) return false;
  const track = findTrack(run.tracks[match.round]);
  const index = run.matches.indexOf(match);
  const result = runAiMatch(
    track,
    run.laps,
    entrant(run, match.a, match.round),
    entrant(run, match.b, match.round),
    deriveSeed(run.seed, MATCH_STREAM + index),
  );
  recordMatch(run, match, result.sides[0], result.sides[1]);
  return true;
}

/** The player's opponent's car and base skill for their race in `match`. */
export function opponentEntry(run: CupRun, match: CupMatch) {
  const seed = opponentOf(match, playerSeed(run));
  return { driver: driver(run, seed), ...entrant(run, seed, match.round) };
}

/**
 * Every driver whose place is settled: those who went out in a round that
 * has finished, and the top two once the final is run.
 */
export function placings(run: CupRun, config: CupConfig = CUP_CONFIG): Placing[] {
  const out: Placing[] = [];
  // Places below the losers of each round: 8 drivers, 4 out in round 0 take 5th to 8th.
  const firstPlace = [5, 3, 2];
  for (let round = 0; round < ROUNDS; round++) {
    const matches = roundMatches(run, round);
    if (matches.length === 0 || matches.some((m) => m.result === null)) continue;
    const losers = matches.map((m) => {
      const result = m.result as MatchResult;
      const aLost = result.winner !== m.a;
      return { seed: aLost ? m.a : m.b, bestLap: (aLost ? result.a : result.b).bestLap };
    });
    losers
      .sort((x, y) => x.bestLap - y.bestLap || x.seed - y.seed)
      .forEach((loser, i) => {
        const place = firstPlace[round] + i;
        out.push({ ...loser, place, points: cupPoints(place, config), outIn: round });
      });
    if (round === ROUNDS - 1) {
      const final = matches[0];
      const result = final.result as MatchResult;
      out.push({
        seed: result.winner,
        place: 1,
        points: cupPoints(1, config),
        outIn: null,
        bestLap: (result.winner === final.a ? result.a : result.b).bestLap,
      });
    }
  }
  return out.sort((x, y) => x.place - y.place);
}

/** The player's place once settled, else null. */
export function playerPlacing(run: CupRun, config: CupConfig = CUP_CONFIG): Placing | null {
  return placings(run, config).find((p) => p.seed === playerSeed(run)) ?? null;
}
