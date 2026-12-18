// Measures quick-race difficulty: for each race track and each difficulty,
// runs the class B rival over many seeded races (with the personalities that
// difficulty rolls) and prints its average lap, how far that is off the ideal
// lap for the same car, its offs per race, and the gaps between difficulties.
// Run with `npm run difficulty` after changing aiSkill or rival tuning.
// Optional arguments: races per difficulty (default 24) and class (B, A or S).

import type { Difficulty, Personality } from '../src/sim/ai';
import { classRival, findClass, idealTrackLap, type CarClassId } from '../src/sim/carClass';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { createRace } from '../src/sim/race';
import { RACE_TRACKS } from '../src/sim/tracks';
import { AI_EASY_MISTAKE_CHANCE, RESPAWN_DELAY, SIM_STEP } from '../src/sim/tuning';

const RACES = Number(process.argv[2] ?? 24);
const CLASS = (process.argv[3] ?? 'B') as CarClassId;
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
function rivalRun(trackIndex: number, difficulty: Difficulty, seed: number): Result {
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
      ? { rivalExpertSlip: skill.hard }
      : {
          rivalSkill: skill[difficulty],
          rivalPersonality: personalities[seed % personalities.length],
          rivalMistakeChance: difficulty === 'easy' ? AI_EASY_MISTAKE_CHANCE : 0,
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
