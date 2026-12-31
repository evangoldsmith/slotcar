// Stat balance: moving any one stat from 1 to 10 (the others at the demo
// car's values) cuts the ideal lap by about the same share on average over the
// race tracks, so no stat is the only one worth buying. `npm run balance`
// prints the full table.

import { describe, expect, it } from 'vitest';
import { idealTrackLap } from '../src/sim/carClass';
import type { CarStats } from '../src/sim/carStats';
import { RACE_TRACKS } from '../src/sim/tracks';

const ANCHOR: CarStats = { speed: 5, acceleration: 4, handling: 4 };

function meanGain(stat: keyof CarStats): number {
  const gains = RACE_TRACKS.map((track) => {
    const low = idealTrackLap({ ...ANCHOR, [stat]: 1 }, track.id);
    const high = idealTrackLap({ ...ANCHOR, [stat]: 10 }, track.id);
    return (low - high) / low;
  });
  return gains.reduce((sum, gain) => sum + gain, 0) / gains.length;
}

describe('stat balance', () => {
  it('makes speed, acceleration and handling worth about the same lap time', () => {
    const gains = (['speed', 'acceleration', 'handling'] as const).map(meanGain);
    for (const gain of gains) {
      expect(gain).toBeGreaterThan(0.04);
      expect(gain).toBeLessThan(0.1);
    }
    // Handling leads a little: it sets both the grip and how big a slide can be held.
    expect(Math.max(...gains) / Math.min(...gains)).toBeLessThan(1.3);
  });
});
