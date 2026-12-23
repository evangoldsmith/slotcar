// Counts how often the computer's cars fly off in the races people really
// play: three rivals in four slots, in quick races at each difficulty and in
// cups. A quick stand-in drives the player's car, so the rivals are mostly
// chasing, when cup catch-up asks most of them. Changes nothing.
// Run with `npm run offs` (optional: races per track, default 8; class B, A
// or S, default all three).

import { aiWantsThrottle, buildSpeedProfile, type Difficulty } from '../src/sim/ai';
import { classRival, findClass, type CarClassId } from '../src/sim/carClass';
import { DEMO_CAR_ID, GARAGE_CARS, getCar } from '../src/sim/cars';
import { CUP_CONFIG } from '../src/sim/cup/cups';
import { createField, rivalCarOn, rivalSkill } from '../src/sim/cup/field';
import { createGroupRace, fourCarTrack, type GroupEntrant } from '../src/sim/groupRace';
import type { TrackDefinition } from '../src/sim/track';
import { RACE_TRACKS } from '../src/sim/tracks';
import { SIM_STEP } from '../src/sim/tuning';
import { rivalEntries } from '../src/modes/fourCar';

const RACES = Number(process.argv[2] ?? 8);
const CLASSES = (process.argv[3] ? [process.argv[3]] : ['B', 'A', 'S']) as CarClassId[];
/** The stand-in's share of the safe speed: quicker than any rival, and never off. */
const PLAYER_PACE = 0.99;
const QUICK_RACE_LAPS = 5;
const MAX_STEPS = 900 / SIM_STEP;
const MODES = ['easy', 'normal', 'hard', 'cup'] as const;
type Mode = (typeof MODES)[number];

/** The player's car, the entrants in lane order and the race's length, as the game sets them up. */
function entrantsFor(mode: Mode, track: TrackDefinition, classId: CarClassId, seed: number) {
  const car = classRival(getCar(DEMO_CAR_ID), findClass(classId), track.id);
  if (mode !== 'cup') {
    const lane = seed % 4;
    const entrants: GroupEntrant[] = rivalEntries(
      track,
      car,
      car.defaultPaint,
      lane,
      mode satisfies Difficulty,
    );
    return { entrants, laps: QUICK_RACE_LAPS };
  }
  const field = createField(seed, classId, { car, paint: car.defaultPaint }, GARAGE_CARS);
  const entrants = field.map((driver): GroupEntrant => ({
    car: rivalCarOn(driver, classId, track.id),
    driver: driver.isPlayer
      ? { type: 'person' }
      : {
          type: 'ai',
          skill: rivalSkill(driver, track),
          personality: driver.personality,
          mistakesPerLap: 0,
        },
  }));
  return { entrants, laps: CUP_CONFIG.laps };
}

/** Offs in one race, by driving style ('expert' on hard). */
function raceOffs(mode: Mode, track: TrackDefinition, classId: CarClassId, seed: number) {
  const { entrants, laps } = entrantsFor(mode, track, classId, seed);
  const race = createGroupRace({
    seed,
    track: fourCarTrack(track),
    entrants,
    laps,
    catchUp: mode === 'cup',
  });
  const mine = entrants.findIndex(({ driver }) => driver.type === 'person');
  const lane = race.track.lanes[mine];
  const profile = buildSpeedProfile(lane, entrants[mine].car.physics);
  const offs: Record<string, number> = {};
  for (let step = 0; step < MAX_STEPS && !race.over; step++) {
    // One press and release starts the lights.
    const held =
      race.lights.phase === 'green'
        ? aiWantsThrottle(race.racers[mine].car, lane, profile, PLAYER_PACE)
        : race.lights.phase === 'grid';
    for (const event of race.step(entrants.map((_, i) => i === mine && held))) {
      if (event.type !== 'deslot' || event.racer === mine) continue;
      const { driver } = entrants[event.racer];
      const style = driver.type === 'ai' ? driver.personality : driver.type;
      offs[style] = (offs[style] ?? 0) + 1;
    }
  }
  if (!race.over) throw new Error(`${track.id}: a ${mode} race never finished`);
  return offs;
}

console.log('Offs per race, all three rivals together (then by driving style, over every race)\n');
for (const classId of CLASSES) {
  for (const mode of MODES) {
    const styles: Record<string, number> = {};
    const cells: string[] = [];
    let all = 0;
    for (const track of RACE_TRACKS) {
      let total = 0;
      for (let seed = 0; seed < RACES; seed++) {
        for (const [style, count] of Object.entries(raceOffs(mode, track, classId, seed))) {
          styles[style] = (styles[style] ?? 0) + count;
          total += count;
        }
      }
      all += total;
      cells.push(`${track.id.split('-')[0]} ${(total / RACES).toFixed(1)}`);
    }
    const races = RACES * RACE_TRACKS.length;
    const byStyle = Object.entries(styles).map(([s, n]) => `${s} ${(n / races).toFixed(2)}`);
    console.log(
      `${classId} ${mode.padEnd(6)} ${(all / races).toFixed(2)}   ${cells.join('  ')}   (${byStyle.join(', ')})`,
    );
  }
}
