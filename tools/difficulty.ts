// Measures quick-race difficulty: for each race track and each difficulty,
// runs the class B rival over many seeded races (with the personalities that
// difficulty rolls) and prints its average lap, how far that is off the ideal
// lap for the same car, its offs per race, and the gaps between difficulties.
// Run with `npm run difficulty` after changing aiSkill or rival tuning.
// Optional arguments: races per difficulty (default 24) and class (B, A or S).
//
// The ideal lap is the fastest lap the physics allows for the car: every
// corner in the biggest slide it can hold steady, braking and accelerating
// perfectly (idealLapTime in sim/trackChecks.ts). Nobody quite reaches it.
//
// To retune: `npm run difficulty -- --calibrate 36 20 4` searches each track
// for the aiSkill values that put the rival's mean lap 36% (easy), 20%
// (normal) and 4% (hard, optional) over the ideal lap, and writes them into
// data/tracks/*.json. Then run it plain to check. Hard is the expert driver:
// its aiSkill.hard is the share of its slip limit it uses (0 to 1), so very
// fast hard targets may be out of reach; the closest value is written.
//
// Cups: `npm run difficulty -- --calibrate-cup 28 19` sets each track's
// cupSkill so a balanced rival at `low` is 28% and at `high` 19% over the
// ideal lap. Star levels sit between them (starSkill in data/cups.json:
// 0 is low, 1 is high, 5 stars is past high). Plain runs print a cup row too.

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Difficulty, Personality } from '../src/sim/ai';
import { classRival, findClass, idealTrackLap, type CarClassId } from '../src/sim/carClass';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { createRace } from '../src/sim/race';
import { RACE_TRACKS } from '../src/sim/tracks';
import { AI_EASY_MISTAKES_PER_LAP, RESPAWN_DELAY, SIM_STEP } from '../src/sim/tuning';

const calibrateAt = process.argv.indexOf('--calibrate');
const CALIBRATE =
  calibrateAt === -1
    ? null
    : {
        easy: Number(process.argv[calibrateAt + 1]) / 100,
        normal: Number(process.argv[calibrateAt + 2]) / 100,
        hard:
          process.argv[calibrateAt + 3] === undefined
            ? null
            : Number(process.argv[calibrateAt + 3]) / 100,
      };
const cupAt = process.argv.indexOf('--calibrate-cup');
const CALIBRATE_CUP =
  cupAt === -1
    ? null
    : { low: Number(process.argv[cupAt + 1]) / 100, high: Number(process.argv[cupAt + 2]) / 100 };
const plainArgs = calibrateAt === -1 && cupAt === -1 ? process.argv.slice(2) : [];
const RACES = Number(plainArgs[0] ?? (CALIBRATE ? 16 : 24));
const CLASS = (plainArgs[1] ?? 'B') as CarClassId;
/** Halvings of the skill range when calibrating: 9 gives about 0.001. */
const CALIBRATE_STEPS = 9;
const SKILL_LOW = 0.5;
const SKILL_HIGH = 1.05;
/** The expert's share of its slip limit, searched for hard. */
const EXPERT_SLIP_LOW = 0;
const EXPERT_SLIP_HIGH = 1;
const LAPS = 3;
/** Long enough for any rival to finish; a race that runs over is reported, s. */
const MAX_RACE_SECONDS = 600;
const DIFFICULTIES: readonly Difficulty[] = (process.env.ONLY ?? 'easy,normal,hard').split(
  ',',
) as Difficulty[];
/** The personalities quick race rolls per difficulty (see modes/session.ts); hard is the expert. */
const PERSONALITIES: Record<Difficulty, readonly Personality[]> = {
  easy: ['steady', 'balanced'],
  normal: ['steady', 'balanced', 'aggressive'],
  hard: ['balanced'],
};

interface Result {
  lap: number;
  offs: number;
}

/** The rival alone (the player never presses after the start), LAPS laps: mean lap and offs. */
function rivalRun(
  trackIndex: number,
  difficulty: Difficulty,
  seed: number,
  skillOverride?: number,
  cupRival = false,
): Result {
  const track = RACE_TRACKS[trackIndex];
  if (track.kind !== 'path') throw new Error('path tracks only');
  const car = classRival(getCar(DEMO_CAR_ID), findClass(CLASS), track.id);
  const skill = track.data.aiSkill;
  const personalities = PERSONALITIES[difficulty];
  const race = createRace({
    seed,
    track,
    playerCar: car,
    rivalCar: car,
    laps: LAPS,
    ...(difficulty === 'hard'
      ? { rivalExpertSlip: skillOverride ?? skill.hard }
      : {
          rivalSkill: skillOverride ?? skill[difficulty],
          rivalPersonality: cupRival ? 'balanced' : personalities[seed % personalities.length],
          rivalMistakesPerLap: difficulty === 'easy' && !cupRival ? AI_EASY_MISTAKES_PER_LAP : 0,
        }),
  });
  let offs = 0;
  for (let step = 0; step < MAX_RACE_SECONDS / SIM_STEP; step++) {
    // One press starts the race; then the player's car sits still.
    for (const event of race.step({ playerThrottle: step === 0 })) {
      if (event.type === 'deslot' && event.car === 'rival') offs++;
      if (event.type === 'finish' && event.car === 'rival') {
        return { lap: event.raceTime / LAPS, offs };
      }
    }
  }
  return { lap: Infinity, offs };
}

/** Mean lap of the rival at this skill over RACES races. */
function meanLap(
  trackIndex: number,
  difficulty: Difficulty,
  skill: number,
  cupRival = false,
): number {
  // The expert has no random choices, so one race is enough for hard.
  const races = difficulty === 'hard' ? 1 : RACES;
  let lap = 0;
  for (let seed = 0; seed < races; seed++)
    lap += rivalRun(trackIndex, difficulty, seed, skill, cupRival).lap;
  return lap / races;
}

/** Searches the setting in [low, high] whose mean lap is `target` over the ideal; higher settings are faster. */
function search(
  trackIndex: number,
  difficulty: Difficulty,
  ideal: number,
  target: number,
  low: number,
  high: number,
  cupRival = false,
): number {
  for (let step = 0; step < CALIBRATE_STEPS; step++) {
    const mid = (low + high) / 2;
    if (meanLap(trackIndex, difficulty, mid, cupRival) / ideal - 1 > target) low = mid;
    else high = mid;
  }
  return Math.round(((low + high) / 2) * 1000) / 1000;
}

/** Finds each track's easy and normal skill for the targets and writes them into its JSON. */
function calibrate(targets: { easy: number; normal: number; hard: number | null }): void {
  for (let i = 0; i < RACE_TRACKS.length; i++) {
    const track = RACE_TRACKS[i];
    if (track.kind !== 'path') continue;
    const ideal = idealTrackLap(findClass(CLASS).paceCar, track.id);
    const easy = search(i, 'easy', ideal, targets.easy, SKILL_LOW, SKILL_HIGH);
    const normal = search(i, 'normal', ideal, targets.normal, SKILL_LOW, SKILL_HIGH);
    const hard =
      targets.hard === null
        ? track.data.aiSkill.hard
        : search(i, 'hard', ideal, targets.hard, EXPERT_SLIP_LOW, EXPERT_SLIP_HIGH);
    const file = path.join('data', 'tracks', `${track.id}.json`);
    const text = readFileSync(file, 'utf8').replace(
      /("aiSkill":\s*\{\s*"easy":\s*)[\d.]+(,\s*"normal":\s*)[\d.]+(,\s*"hard":\s*)[\d.]+/,
      `$1${easy}$2${normal}$3${hard}`,
    );
    writeFileSync(file, text);
    console.log(`${track.id}: easy ${easy}, normal ${normal}, hard ${hard}`);
  }
}

/** Sets each track's cupSkill low and high for the targets (balanced rival, no mistakes). */
function calibrateCup(targets: { low: number; high: number }): void {
  for (let i = 0; i < RACE_TRACKS.length; i++) {
    const track = RACE_TRACKS[i];
    if (track.kind !== 'path') continue;
    const ideal = idealTrackLap(findClass(CLASS).paceCar, track.id);
    const low = search(i, 'normal', ideal, targets.low, SKILL_LOW, SKILL_HIGH, true);
    const high = search(i, 'normal', ideal, targets.high, SKILL_LOW, SKILL_HIGH, true);
    const file = path.join('data', 'tracks', `${track.id}.json`);
    const text = readFileSync(file, 'utf8').replace(
      /("cupSkill":\s*\{\s*"low":\s*)[\d.]+(,\s*"high":\s*)[\d.]+/,
      `$1${low}$2${high}`,
    );
    writeFileSync(file, text);
    console.log(`${track.id}: cup low ${low}, high ${high}`);
  }
}

if (CALIBRATE_CUP) {
  calibrateCup(CALIBRATE_CUP);
  process.exit(0);
}

if (CALIBRATE) {
  calibrate(CALIBRATE);
  process.exit(0);
}

const pad = (text: string | number, width: number) => String(text).padStart(width);
const pct = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;

console.log(
  `Class ${CLASS} rival, ${RACES} races of ${LAPS} laps per difficulty. ` +
    `"vs ideal" is the mean lap over the ideal lap for the same car; an off costs about ${RESPAWN_DELAY}s+.\n`,
);
console.log(
  pad('track', 22) +
    pad('ideal', 8) +
    DIFFICULTIES.map((d) => pad(`${d} lap / vs ideal / offs`, 30)).join('') +
    pad('easy vs normal', 16) +
    pad('normal vs hard', 16),
);
const sums: Record<Difficulty, number> = { easy: 0, normal: 0, hard: 0 };
let tracks = 0;
for (let i = 0; i < RACE_TRACKS.length; i++) {
  const track = RACE_TRACKS[i];
  if (track.kind !== 'path') continue;
  tracks++;
  const ideal = idealTrackLap(findClass(CLASS).paceCar, track.id);
  const mean: Record<Difficulty, number> = { easy: 0, normal: 0, hard: 0 };
  const cells = DIFFICULTIES.map((difficulty) => {
    let lap = 0;
    let offs = 0;
    for (let seed = 0; seed < RACES; seed++) {
      const result = rivalRun(i, difficulty, seed);
      lap += result.lap;
      offs += result.offs;
    }
    mean[difficulty] = lap / RACES;
    sums[difficulty] += mean[difficulty] / ideal - 1;
    return pad(
      `${mean[difficulty].toFixed(2)}s / ${pct(mean[difficulty] / ideal - 1)} / ${(offs / RACES).toFixed(2)}`,
      30,
    );
  });
  console.log(
    pad(track.id, 22) +
      pad(ideal.toFixed(2), 8) +
      cells.join('') +
      pad(pct(mean.easy / mean.normal - 1), 16) +
      pad(pct(mean.normal / mean.hard - 1), 16),
  );
}
console.log(
  '\nMean vs ideal: ' + DIFFICULTIES.map((d) => `${d} ${pct(sums[d] / tracks)}`).join(', '),
);

console.log('\nCup rivals (balanced, no catch-up): mean lap vs ideal at cupSkill low and high');
for (let i = 0; i < RACE_TRACKS.length; i++) {
  const track = RACE_TRACKS[i];
  if (track.kind !== 'path') continue;
  const ideal = idealTrackLap(findClass(CLASS).paceCar, track.id);
  const { low, high } = track.data.cupSkill;
  const lowLap = meanLap(i, 'normal', low, true);
  const highLap = meanLap(i, 'normal', high, true);
  console.log(
    pad(track.id, 22) +
      pad(`low ${low}: ${pct(lowLap / ideal - 1)}`, 22) +
      pad(`high ${high}: ${pct(highLap / ideal - 1)}`, 22),
  );
}
