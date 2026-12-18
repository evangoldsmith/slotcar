// The plain city around Harbor: plenty of blocks, all on land, all outside the
// map square (so far from the road), the same every time, and taller further out.

import { describe, expect, it } from 'vitest';
import { outskirtBuildings } from '../src/sim/outskirts';
import { distanceToCenterline } from '../src/sim/scenery';
import { onLand } from '../src/sim/town';
import { buildTrack } from '../src/sim/track';
import { harborStreetCircuit } from '../src/sim/tracks/harborStreetCircuit';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';

const data = harborStreetCircuit.data;
const buildings = outskirtBuildings(data);
const half = (data.map.size / 2) * data.map.scale;

describe('outskirts', () => {
  it('fills the land around the map with a few thousand buildings', () => {
    expect(buildings.length).toBeGreaterThan(2000);
    expect(outskirtBuildings(pinewoodPark.data)).toEqual([]);
  });

  it('places the same buildings every time', () => {
    expect(outskirtBuildings(data)).toEqual(buildings);
  });

  it('keeps every building on land and outside the map square', () => {
    const track = buildTrack(harborStreetCircuit);
    for (const b of buildings) {
      for (const x of [b.minX, b.maxX]) {
        for (const z of [b.minZ, b.maxZ]) {
          expect(onLand(data, { x: b.at.x + x, z: b.at.z + z })).toBe(true);
        }
      }
      const outside =
        b.at.x + b.maxX < -half ||
        b.at.x + b.minX > half ||
        b.at.z + b.maxZ < -half ||
        b.at.z + b.minZ > half;
      expect(outside).toBe(true);
    }
    const nearest = Math.min(...buildings.map((b) => distanceToCenterline(track, b.at)));
    expect(nearest).toBeGreaterThan(10);
  });

  it('rises from the low floors beside the map to the high ones at the reach', () => {
    const outskirts = data.scenery.town?.outskirts;
    if (!outskirts) throw new Error('Harbor has outskirts');
    const distance = (b: (typeof buildings)[number]) => Math.hypot(b.at.x, b.at.z);
    const sorted = [...buildings].sort((a, b) => distance(a) - distance(b));
    const mean = (list: typeof buildings) =>
      list.reduce((sum, b) => sum + b.floors, 0) / list.length;
    const tenth = Math.floor(sorted.length / 10);
    expect(mean(sorted.slice(0, tenth))).toBeLessThan(mean(sorted.slice(-tenth)));
    for (const b of buildings) {
      expect(b.floors).toBeGreaterThanOrEqual(1);
      expect(b.floors).toBeLessThanOrEqual(outskirts.floors[1] + 2);
    }
  });
});
