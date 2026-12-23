// Measures cup races: how a player of a given pace does against a cup's three
// rivals (their stars from data/cups.json), with catch-up off and on (rival
// pace following the gap; see ai.ts updateCatchUp and the CATCH_UP_* values
// in sim/tuning.ts). A bot stands in for the player: it drives the class pace
// car at a share of the best rival's pace, and in the "one off" rows it holds
// the throttle through a corner on lap 1 and flies off. For each case it
// prints how often the bot wins, its average points and its average gap to
// the best rival, over every race track.
// Run with `npm run catchup` (optional: races per track, default 6).

import { createRivalDriver, rivalWantsThrottle } from '../src/sim/ai';
import { classRival, findClass } from '../src/sim/carClass';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { CUP_CONFIG, racePoints } from '../src/sim/cup/cups';
import {
  createGroupRace,
  finishRace,
  fourCarTrack,
  gapBetween,
  runningOrder,
} from '../src/sim/groupRace';
import { createRng } from '../src/sim/rng';
import type { TrackDefinition } from '../src/sim/track';
import { RACE_TRACKS } from '../src/sim/tracks';
import { SIM_STEP } from '../src/sim/tuning';

const RACES = Number(process.argv[2] ?? 6);
/** The player bot's pace as a share of the best rival's. */
const PLAYER_PACE = [0.95, 0.98, 1.0, 1.02, 1.05];
/** When the bot throws its car off in the "one off" rows, s of race time. */
const OFF_AT = 4;
const MAX_STEPS = 600 / SIM_STEP;
const BOT = 0;
const BEST_RIVAL = 1;

interface Outcome {
  place: number;
  /** Seconds the player finished behind the best rival (negative: ahead). */
  gap: number;
  /** The three rivals' offs. */
  rivalOffs: number;
}

/** The rival's skill on this track for a star count, as in cup/field.ts. */
function skillFor(track: TrackDefinition, stars: number): number {
  if (track.kind !== 'path') throw new Error('path tracks only');
  const { low, high } = track.data.cupSkill;
  return low + (high - low) * CUP_CONFIG.starSkill[stars - 1];
}

function race(
  track: TrackDefinition,
  seed: number,
  pace: number,
  off: boolean,
  catchUp: boolean,
): Outcome {
  const car = classRival(getCar(DEMO_CAR_ID), findClass('B'), track.id);
  const skills = CUP_CONFIG.rivalStars.map((stars) => skillFor(track, stars));
  const sim = createGroupRace({
    seed,
    track: fourCarTrack(track),
    laps: CUP_CONFIG.laps,
    catchUp,
    entrants: [
      { car, driver: { type: 'person' } },
      ...skills.map((skill) => ({
        car,
        driver: { type: 'ai', skill, personality: 'balanced', mistakesPerLap: 0 } as const,
      })),
    ],
  });
  const bot = sim.racers[BOT];
  const lane = sim.track.lanes[BOT];
  const driver = createRivalDriver(
    lane,
    car.physics,
    createRng(seed + 1000),
    skills[0] * pace,
    'steady',
  );
  let thrownOff = !off;
  let rivalOffs = 0;
  for (let step = 0; step < MAX_STEPS && bot.standing.finishTime === null; step++) {
    const green = sim.lights.phase === 'green';
    const throttle = green
      ? (!thrownOff && bot.timing.clock > OFF_AT) || rivalWantsThrottle(bot.car, lane, driver)
      : sim.lights.phase === 'grid';
    for (const event of sim.step([throttle])) {
      if (event.type !== 'deslot') continue;
      if (event.racer === BOT) thrownOff = true;
      else rivalOffs++;
    }
  }
  finishRace(sim);
  return {
    place: runningOrder(sim.racers).indexOf(BOT) + 1,
    gap: gapBetween(bot, sim.racers[BEST_RIVAL]) ?? 0,
    rivalOffs,
  };
}

const pad = (text: string | number, width: number) => String(text).padStart(width);
const tracks = RACE_TRACKS.filter((track) => track.kind === 'path');
const races = tracks.length * RACES;
console.log(
  `${RACES} races of ${CUP_CONFIG.laps} laps per track, class B, ` +
    `rivals of ${CUP_CONFIG.rivalStars.join(', ')} stars. Each pair is catch-up off / on.\n`,
);
console.log(
  pad('player pace', 12) +
    pad('offs', 6) +
    pad('wins', 14) +
    pad('points', 14) +
    pad('gap to best', 18) +
    pad('rival offs', 14),
);
for (const off of [false, true]) {
  for (const pace of PLAYER_PACE) {
    const [without, withIt] = [false, true].map((catchUp) => {
      const total = { wins: 0, points: 0, gap: 0, offs: 0 };
      for (const track of tracks) {
        for (let seed = 0; seed < RACES; seed++) {
          const result = race(track, seed, pace, off, catchUp);
          if (result.place === 1) total.wins++;
          total.points += racePoints(result.place);
          total.gap += result.gap;
          total.offs += result.rivalOffs;
        }
      }
      return total;
    });
    const pair = (show: (total: typeof without) => string) => `${show(without)} / ${show(withIt)}`;
    console.log(
      pad(`${Math.round(pace * 100)}%`, 12) +
        pad(off ? 1 : 0, 6) +
        pad(
          pair((t) => `${Math.round((t.wins / races) * 100)}%`),
          14,
        ) +
        pad(
          pair((t) => (t.points / races).toFixed(1)),
          14,
        ) +
        pad(
          pair((t) => `${(t.gap / races).toFixed(2)}s`),
          18,
        ) +
        pad(
          pair((t) => (t.offs / races).toFixed(2)),
          14,
        ),
    );
  }
}
console.log(
  '\ngap to best: seconds the player finished behind the best rival (negative: ahead). ' +
    'rival offs: all three, per race.',
);
