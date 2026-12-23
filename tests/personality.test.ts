// Rival personalities: a steady rival never comes off and is a little slower,
// an aggressive one is quicker over a lap but flies off in some races, and a
// balanced one drives exactly as the plain profile driver did.

import { describe, expect, it } from 'vitest';
import type { Personality } from '../src/sim/ai';
import { classRival, findClass } from '../src/sim/carClass';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { runAiMatch } from '../src/sim/cup/aiMatch';
import { parseCupConfig } from '../src/sim/cup/cups';
import cupsJson from '../data/cups.json';
import { createRace } from '../src/sim/race';
import { RACE_TRACKS } from '../src/sim/tracks';

const SEEDS = 6;

/** Over a few seeds on every track, `who` against a balanced twin: their offs and mean best-lap ratio. */
function against(who: Personality) {
  let offs = 0;
  let racesWithOff = 0;
  let lapRatio = 0;
  let races = 0;
  for (const track of RACE_TRACKS) {
    if (track.kind !== 'path') continue;
    const car = classRival(getCar(DEMO_CAR_ID), findClass('B'), track.id);
    const skill = track.data.aiSkill.normal;
    for (let seed = 0; seed < SEEDS; seed++) {
      // Swap lanes every other seed so neither lane favours one side.
      const mine = { car, skill, personality: who };
      const twin = { car, skill, personality: 'balanced' as const };
      const swap = seed % 2 === 1;
      const result = swap
        ? runAiMatch(track, 3, twin, mine, seed)
        : runAiMatch(track, 3, mine, twin, seed);
      const me = result.sides[swap ? 1 : 0];
      const other = result.sides[swap ? 0 : 1];
      offs += me.deslots;
      if (me.deslots > 0) racesWithOff++;
      lapRatio += me.bestLap / other.bestLap;
      races++;
    }
  }
  return { offs, offRate: racesWithOff / races, lapRatio: lapRatio / races };
}

describe('rival personalities', () => {
  it('keeps a steady rival on the track, a little slower', () => {
    const steady = against('steady');
    expect(steady.offs).toBe(0);
    expect(steady.lapRatio).toBeGreaterThan(1.003);
  });

  it('makes an aggressive rival quicker over a lap but off in some races', () => {
    const aggressive = against('aggressive');
    expect(aggressive.lapRatio).toBeLessThan(0.997);
    expect(aggressive.offRate).toBeGreaterThan(0.1);
    expect(aggressive.offRate).toBeLessThan(0.7);
  });

  it('drives a balanced rival the same as leaving the personality out', () => {
    const track = RACE_TRACKS[0];
    const car = getCar(DEMO_CAR_ID);
    const run = (personality?: Personality) => {
      const race = createRace({
        seed: 4,
        track,
        playerCar: car,
        rivalCar: car,
        laps: 2,
        rivalPersonality: personality,
      });
      for (let i = 0; i < 120 * 120 && !race.over; i++) race.step({ playerThrottle: i % 90 < 60 });
      return race.standings.rival.finishTime;
    };
    expect(run('balanced')).toBe(run(undefined));
  });

  it('rejects an unknown personality in cups.json', () => {
    const broken = structuredClone(cupsJson) as { rivals: { personality?: string }[] };
    broken.rivals[0].personality = 'reckless';
    expect(() => parseCupConfig(broken)).toThrow(/personality/);
  });
});
