// Measures the cup catch-up (rival pace following the gap; see ai.ts
// updateCatchUp and the CATCH_UP_* values in sim/tuning.ts). A bot stands in
// for the player: it drives the same car as the rival at a share of the
// rival's pace, and in the "one off" rows it holds the throttle through a
// corner on lap 1 and flies off. For each case it prints the player's win
// rate and mean finish gap, with catch-up off and on, over every race track.
// Run with `npm run catchup` (optional: races per track, default 6).

import { createRivalDriver, rivalWantsThrottle } from '../src/sim/ai';
import { classRival, findClass } from '../src/sim/carClass';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { createRace } from '../src/sim/race';
import { createRng } from '../src/sim/rng';
import { RACE_TRACKS } from '../src/sim/tracks';
import { SIM_STEP } from '../src/sim/tuning';

const RACES = Number(process.argv[2] ?? 6);
const LAPS = 3;
/** The player bot's pace as a share of the rival's. */
const PLAYER_PACE = [0.95, 0.98, 1.0, 1.02, 1.05];
/** When the bot throws its car off in the "one off" rows, s of race time. */
const OFF_AT = 4;
const MAX_STEPS = 600 / SIM_STEP;

interface Outcome {
  won: boolean;
  /** Seconds the player finished behind (negative: ahead). */
  gap: number;
  /** The rival's offs. */
  rivalOffs: number;
}

function race(
  trackIndex: number,
  seed: number,
  pace: number,
  off: boolean,
  catchUp: boolean,
): Outcome {
  const track = RACE_TRACKS[trackIndex];
  if (track.kind !== 'path') throw new Error('path tracks only');
  const car = classRival(getCar(DEMO_CAR_ID), findClass('B'), track.id);
  // A mid-field cup rival: halfway through the track's cup skill range.
  const skill = (track.data.cupSkill.low + track.data.cupSkill.high) / 2;
  const sim = createRace({
    seed,
    track,
    playerCar: car,
    rivalCar: car,
    laps: LAPS,
    rivalSkill: skill,
    rivalPersonality: 'balanced',
    rivalCatchUp: catchUp,
  });
  const lane = sim.track.lanes[sim.player.laneIndex];
  const bot = createRivalDriver(lane, car.physics, createRng(seed + 1000), skill * pace, 'steady');
  let thrownOff = !off;
  let rivalOffs = 0;
  const finish: Record<string, number> = {};
  for (let step = 0; step < MAX_STEPS && !sim.over; step++) {
    const sending = !thrownOff && sim.timing.clock > OFF_AT;
    const throttle = step === 0 || sending || rivalWantsThrottle(sim.player, lane, bot);
    for (const event of sim.step({ playerThrottle: throttle })) {
      if (event.type === 'deslot' && event.car === 'player') thrownOff = true;
      if (event.type === 'deslot' && event.car === 'rival') rivalOffs++;
      if (event.type === 'finish') finish[event.car] = event.raceTime;
    }
  }
  const gap = (finish.player ?? Infinity) - (finish.rival ?? Infinity);
  return { won: gap < 0, gap, rivalOffs };
}

const pad = (text: string | number, width: number) => String(text).padStart(width);
console.log(`${RACES} races of ${LAPS} laps per track; mid-field class B cup rival.\n`);
console.log(
  pad('player pace', 12) +
    pad('offs', 6) +
    pad('win% off', 10) +
    pad('win% on', 10) +
    pad('gap off', 10) +
    pad('gap on', 10) +
    pad('rival offs off/on', 19),
);
for (const off of [false, true]) {
  for (const pace of PLAYER_PACE) {
    const totals = { off: { wins: 0, gap: 0, offs: 0 }, on: { wins: 0, gap: 0, offs: 0 } };
    let n = 0;
    for (let t = 0; t < RACE_TRACKS.length; t++) {
      if (RACE_TRACKS[t].kind !== 'path') continue;
      for (let seed = 0; seed < RACES; seed++) {
        for (const catchUp of [false, true]) {
          const result = race(t, seed, pace, off, catchUp);
          const total = catchUp ? totals.on : totals.off;
          if (result.won) total.wins++;
          total.gap += result.gap;
          total.offs += result.rivalOffs;
        }
        n++;
      }
    }
    console.log(
      pad(`${Math.round(pace * 100)}%`, 12) +
        pad(off ? 1 : 0, 6) +
        pad(`${Math.round((totals.off.wins / n) * 100)}%`, 10) +
        pad(`${Math.round((totals.on.wins / n) * 100)}%`, 10) +
        pad(`${(totals.off.gap / n).toFixed(2)}s`, 10) +
        pad(`${(totals.on.gap / n).toFixed(2)}s`, 10) +
        pad(`${(totals.off.offs / n).toFixed(2)} / ${(totals.on.offs / n).toFixed(2)}`, 19),
    );
  }
}
console.log(
  '\ngap: seconds the player finished behind the rival (negative: ahead). rival offs: per race.',
);
