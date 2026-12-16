// Summit's terrain: the natural height field follows the handoff formula, the
// ledge under the road is flat and blends back to the hillside, and the bridge
// is not cut into the ground. Flat tracks have no terrain at all.

import { describe, expect, it } from 'vitest';
import { naturalHeight } from '../src/sim/terrain';
import { buildTrack } from '../src/sim/track';
import { mapToWorld } from '../src/sim/trackData';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import { summitHillClimb } from '../src/sim/tracks/summitHillClimb';

const data = summitHillClimb.data;
const track = buildTrack(summitHillClimb);
const terrain = data.terrain;
if (!terrain) throw new Error('Summit has terrain');

/** The handoff's formula, written out again independently. */
function formula(x: number, z: number): number {
  const center = mapToWorld(data, [350, 170]);
  const sx = 190 * data.map.scale;
  const sz = 200 * data.map.scale;
  let h = 21 * Math.exp(-(((x - center.x) / sx) ** 2) - ((z - center.z) / sz) ** 2);
  h += 0.5 * Math.sin(0.08 * x) * Math.cos(0.07 * z);
  for (const [px, pz, height, radius] of terrain?.peaks ?? []) {
    h += height * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / radius ** 2);
  }
  return h;
}

describe('terrain', () => {
  it('matches the natural height formula', () => {
    const natural = naturalHeight(data);
    for (const [x, z] of [
      [0, 0],
      [12.5, -40],
      [-60, 33],
      [-175, -160],
      [300, 300],
    ]) {
      expect(natural(x, z)).toBeCloseTo(formula(x, z), 9);
    }
    expect(natural(-175, -160)).toBeGreaterThan(40);
  });

  it('cuts a flat ledge 0.22 under the road and blends back to the hillside', () => {
    const ledge = data.width / 2 + terrain.shelf.extraWidth;
    let checked = 0;
    for (let i = 0; i < track.centerline.length; i += 97) {
      if (track.bump[i] >= 0.3) continue;
      const p = track.centerline[i];
      const n = track.normals[i];
      const road = track.elevation[i];
      expect(track.terrain.height(p.x, p.z)).toBeCloseTo(road - terrain.shelf.drop, 9);
      const side = ledge - 0.3;
      expect(track.terrain.height(p.x + n.x * side, p.z + n.z * side)).toBeCloseTo(
        road - terrain.shelf.drop,
        1,
      );
      checked++;
    }
    expect(checked).toBeGreaterThan(15);
    // Far from any road the ground is the hillside.
    expect(track.terrain.height(-175, -160)).toBe(track.terrain.natural(-175, -160));
  });

  it('does not cut the bridge into the ground', () => {
    const upper = track.crossing?.upper ?? -1;
    expect(upper).toBeGreaterThanOrEqual(0);
    const p = track.centerline[upper];
    // Under the bridge the ground follows the lower road, well below the deck.
    expect(track.terrain.height(p.x, p.z)).toBeLessThan(track.elevation[upper] - 2);
  });

  it('keeps the road and its border above the ground all the way round', () => {
    const half = data.width / 2 + 1; // the plastic border reaches 1 past the racing surface
    let lowest = Infinity;
    for (let i = 0; i < track.centerline.length; i++) {
      const p = track.centerline[i];
      const n = track.normals[i];
      for (let offset = -half; offset <= half; offset += half / 4) {
        const ground = track.terrain.height(p.x + n.x * offset, p.z + n.z * offset);
        lowest = Math.min(lowest, track.elevation[i] - ground);
      }
    }
    expect(lowest).toBeGreaterThan(0.1);
  });

  it('leaves flat tracks flat', () => {
    const pinewood = buildTrack(pinewoodPark);
    expect(pinewood.terrain.height(10, -20)).toBe(0);
    expect(naturalHeight(pinewoodPark.data)(5, 5)).toBe(0);
  });
});
