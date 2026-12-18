// The tunnel flag: true only on the lower road between the tunnel's two ends,
// false on the overpass above it and everywhere else, and no track without a
// tunnel has one.

import { describe, expect, it } from 'vitest';
import { buildTrack } from '../src/sim/track';
import { mapToWorld } from '../src/sim/trackData';
import { harborStreetCircuit } from '../src/sim/tracks/harborStreetCircuit';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import { summitHillClimb } from '../src/sim/tracks/summitHillClimb';
import { inTunnelAt } from '../src/sim/tunnel';

const data = harborStreetCircuit.data;
const track = buildTrack(harborStreetCircuit);
const tunnel = data.tunnel;

describe('tunnel', () => {
  it('covers one unbroken stretch of the lower road between its ends', () => {
    if (!tunnel || !track.crossing) throw new Error('Harbor has a tunnel and a crossover');
    const inside = track.inTunnel.map((flag, i) => (flag ? i : -1)).filter((i) => i >= 0);
    expect(inside.length).toBeGreaterThan(100);
    // One run of consecutive samples.
    for (let k = 1; k < inside.length; k++) expect(inside[k] - inside[k - 1]).toBe(1);
    expect(track.inTunnel[track.crossing.lower]).toBe(true);
    const from = mapToWorld(data, tunnel.from);
    const to = mapToWorld(data, tunnel.to);
    for (const i of inside) {
      const p = track.centerline[i];
      expect(p.x).toBeGreaterThanOrEqual(Math.min(from.x, to.x) - 1e-9);
      expect(p.x).toBeLessThanOrEqual(Math.max(from.x, to.x) + 1e-9);
      expect(Math.abs(p.z - from.z)).toBeLessThan(tunnel.halfWidth);
      expect(track.elevation[i]).toBeLessThan(0.5);
    }
    // Its length is about the tunnel's.
    const spacing = track.length / track.centerline.length;
    expect(inside.length * spacing).toBeCloseTo(Math.hypot(to.x - from.x, to.z - from.z), -1);
  });

  it('is false on the overpass above it', () => {
    if (!track.crossing) throw new Error('Harbor has a crossover');
    const upper = track.crossing.upper;
    for (let k = -30; k <= 30; k++) {
      const i = (upper + k + track.centerline.length) % track.centerline.length;
      expect(track.inTunnel[i]).toBe(false);
    }
  });

  it('is absent on tracks without a tunnel', () => {
    for (const definition of [pinewoodPark, summitHillClimb]) {
      expect(buildTrack(definition).inTunnel.some((flag) => flag)).toBe(false);
    }
  });

  it('finds each lane in the tunnel for one stretch of the lap', () => {
    for (const lane of track.lanes) {
      let stretches = 0;
      let inside = 0;
      let before = inTunnelAt(track, lane, track.length - 0.5);
      for (let distance = 0; distance < track.length; distance += 0.5) {
        const now = inTunnelAt(track, lane, distance);
        if (now && !before) stretches++;
        if (now) inside += 0.5;
        before = now;
      }
      expect(stretches).toBe(1);
      expect(inside).toBeGreaterThan(50);
    }
  });
});
