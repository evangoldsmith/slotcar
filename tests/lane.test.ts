// Tests for lane geometry on the demo track: lengths, radii, the curvature
// cap and sampling past the end of a lap.

import { describe, expect, it } from 'vitest';
import { demoTrack } from '../src/sim/tracks/demoTrack';
import { sampleLane, tightestRawRadius } from '../src/sim/lane';
import { PLAYER_LANE, RIVAL_LANE } from '../src/sim/race';
import { buildTrack } from '../src/sim/track';
import { MIN_CORNER_RADIUS } from '../src/sim/tuning';

const track = buildTrack(demoTrack);
const player = track.lanes[PLAYER_LANE];
const rival = track.lanes[RIVAL_LANE];

describe('demo track lanes', () => {
  it('has the demo lap lengths: player ≈ 257, rival ≈ 272 units', () => {
    expect(player.length).toBeGreaterThan(257 * 0.99);
    expect(player.length).toBeLessThan(257 * 1.01);
    expect(rival.length).toBeGreaterThan(272 * 0.99);
    expect(rival.length).toBeLessThan(272 * 1.01);
    // Pinned more tightly so any geometry change is visible in review.
    expect(player.length).toBeCloseTo(256.94, 1);
    expect(rival.length).toBeCloseTo(272.02, 1);
  });

  it('has the expected tightest raw radius per lane', () => {
    // Measured from the demo's own geometry (identical in three.js): about 5.1
    // in the player lane and 6.8 in the rival lane. The M0 handoff quoted 6.8
    // and 7.7; see docs/m0-port-notes.md.
    expect(tightestRawRadius(player)).toBeGreaterThan(5.1 * 0.9);
    expect(tightestRawRadius(player)).toBeLessThan(5.1 * 1.1);
    expect(tightestRawRadius(rival)).toBeGreaterThan(6.8 * 0.9);
    expect(tightestRawRadius(rival)).toBeLessThan(6.8 * 1.1);
  });

  it('caps physics curvature at 1 / MIN_CORNER_RADIUS', () => {
    for (const lane of track.lanes) {
      for (const k of lane.curvature)
        expect(Math.abs(k)).toBeLessThanOrEqual(1 / MIN_CORNER_RADIUS);
    }
  });

  it('keeps the centerline curvature smoothed but uncapped', () => {
    const { centerLane } = track;
    let max = 0;
    for (const k of centerLane.curvature) max = Math.max(max, Math.abs(k));
    expect(max).toBeGreaterThan(0.09); // hay bales go where |curvature| > 0.09
    expect(centerLane.length).toBeGreaterThan(player.length);
    expect(centerLane.length).toBeLessThan(rival.length);
  });

  it('wraps sample() past the lap length and below zero', () => {
    for (const s of [0, 12.3, 100, player.length - 0.01]) {
      const here = sampleLane(player, s);
      for (const wrapped of [
        sampleLane(player, s + player.length),
        sampleLane(player, s - player.length),
      ]) {
        expect(wrapped.index).toBe(here.index);
        expect(wrapped.x).toBeCloseTo(here.x, 6);
        expect(wrapped.z).toBeCloseTo(here.z, 6);
        expect(wrapped.heading).toBeCloseTo(here.heading, 6);
        expect(wrapped.curvature).toBeCloseTo(here.curvature, 9);
      }
    }
  });

  it('interpolates smoothly across the start line', () => {
    const before = sampleLane(player, player.length - 1e-6);
    const after = sampleLane(player, 0);
    expect(Math.hypot(before.x - after.x, before.z - after.z)).toBeLessThan(1e-4);
  });
});
