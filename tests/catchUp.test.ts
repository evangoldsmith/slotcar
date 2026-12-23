// Cup catch-up: inside the dead zone the rival's pace is untouched; with the
// player far behind it eases off, with the player far ahead it quickens, never
// past the limits. The race that uses it is in groupRace.test.ts.

import { describe, expect, it } from 'vitest';
import { createRivalDriver, updateCatchUp } from '../src/sim/ai';
import { getCar } from '../src/sim/cars';
import { createRng } from '../src/sim/rng';
import { buildTrack } from '../src/sim/track';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import { CATCH_UP_DEAD_ZONE, CATCH_UP_MAX_FASTER, CATCH_UP_MAX_SLOWER } from '../src/sim/tuning';

const lane = buildTrack(pinewoodPark).lanes[0];
const driver = () => createRivalDriver(lane, getCar('civic-type-r').physics, createRng(1));

/** Pace after `seconds` of a steady gap. */
function paceAfter(gap: number, seconds = 30): number {
  const rival = driver();
  for (let t = 0; t < seconds * 120; t++) updateCatchUp(rival, gap, 1 / 120);
  return rival.pace;
}

describe('cup catch-up', () => {
  it('does nothing while the gap is inside the dead zone', () => {
    expect(paceAfter(CATCH_UP_DEAD_ZONE * 0.9)).toBe(1);
    expect(paceAfter(-CATCH_UP_DEAD_ZONE * 0.9)).toBe(1);
    expect(paceAfter(Number.NaN)).toBe(1);
  });

  it('slows for a trailing player and quickens for a leading one, within the limits', () => {
    expect(paceAfter(CATCH_UP_DEAD_ZONE + 0.5)).toBeLessThan(1);
    expect(paceAfter(CATCH_UP_DEAD_ZONE + 0.5)).toBeGreaterThan(paceAfter(30));
    expect(paceAfter(30)).toBeCloseTo(1 - CATCH_UP_MAX_SLOWER, 6);
    expect(paceAfter(-30)).toBeCloseTo(1 + CATCH_UP_MAX_FASTER, 6);
  });

  it('eases in rather than jumping', () => {
    expect(paceAfter(30, 0.1)).toBeGreaterThan(1 - CATCH_UP_MAX_SLOWER);
  });
});
