// Pinewood Park's crossover: the bridge lifts the upper pass to its full
// height, leaves the lower pass and the start line on the ground, and never
// dips below it. Lanes share the road height and the car rides on it.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import { getCar } from '../src/sim/cars';
import { laneSlopeAngle, sampleLane } from '../src/sim/lane';
import { createRace } from '../src/sim/race';
import { buildTrack } from '../src/sim/track';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import { RIDE_HEIGHT } from '../src/sim/tuning';

const track = buildTrack(pinewoodPark);
const crossing = track.crossing ?? { upper: -1, lower: -1 };

describe('Pinewood elevation', () => {
  it('finds the crossing and raises only the upper pass', () => {
    expect(crossing).not.toBeNull();
    expect(track.bump[crossing.upper]).toBeCloseTo(1.9, 9);
    expect(track.bump[crossing.lower]).toBe(0);
    expect(track.elevation[crossing.upper]).toBeGreaterThan(1.85);
    expect(track.elevation[crossing.lower]).toBe(0);
  });

  it('keeps the start line on the ground and the road never below it', () => {
    expect(track.bump[0]).toBe(0);
    expect(track.elevation[0]).toBe(0);
    expect(Math.min(...track.bump)).toBeGreaterThanOrEqual(0);
    expect(Math.min(...track.elevation)).toBeGreaterThanOrEqual(0);
  });

  it('carries the height into both lanes, with the climb pitched nose-up', () => {
    for (const lane of track.lanes) {
      const top = lane.cumulative[crossing.upper];
      expect(sampleLane(lane, top).elevation).toBeGreaterThan(1.85);
      expect(laneSlopeAngle(lane, top - 8)).toBeGreaterThan(0.05);
      expect(laneSlopeAngle(lane, top + 8)).toBeLessThan(-0.05);
    }
  });

  it('puts a slotted car on the road surface over the bridge', () => {
    const civic = getCar('civic-type-r');
    const race = createRace({ seed: 1, track: pinewoodPark, playerCar: civic, rivalCar: null });
    const lane = race.track.lanes[0];
    const profile = buildSpeedProfile(lane, civic.physics);
    let maxHeight = 0;
    for (let i = 0; i < 120 * 12; i++) {
      race.step({ playerThrottle: aiWantsThrottle(race.player, lane, profile, 0.9) });
      if (race.player.mode === 'slotted' && race.player.dropIn === 0) {
        const expected = sampleLane(lane, race.player.distance).elevation + RIDE_HEIGHT;
        expect(race.player.position.y).toBeCloseTo(expected, 9);
        maxHeight = Math.max(maxHeight, race.player.position.y);
      }
    }
    expect(maxHeight).toBeGreaterThan(1.85);
  });
});
