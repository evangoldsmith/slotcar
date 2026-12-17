// The ground's height under a track. Flat tracks sit at 0. A mountain track
// has a natural height field (a big hill, small ripples and the ring of
// peaks around it), and a shaped one that cuts a flat ledge into the slope
// for the road and blends back to the hillside. Rendering, scenery placement
// and the tumbling car all use the shaped height. See docs/handoff-summit.md.

import { mapToWorld, type TrackData } from './trackData';
import type { Vec2 } from './vec';

/** Height at a world point, units. */
export type HeightField = (x: number, z: number) => number;

export interface Terrain {
  /** The hillside before the road is cut in. */
  readonly natural: HeightField;
  /** The ground as it is, with the road's ledge. */
  readonly height: HeightField;
}

/** Road samples are hashed in cells this big to find the nearest one quickly, units. */
const HASH_CELL = 9;
/** Samples raised by the bridge more than this are not cut into the ground, units. */
const BRIDGE_BUMP = 0.3;

const flat: HeightField = () => 0;

function smoothstep(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return x * x * (3 - 2 * x);
}

/** The natural height field of a track's terrain; flat if it has none. */
export function naturalHeight(data: TrackData): HeightField {
  const terrain = data.terrain;
  if (!terrain) return flat;
  const center = mapToWorld(data, terrain.mountain.center);
  const spreadX = terrain.mountain.spread[0] * data.map.scale;
  const spreadZ = terrain.mountain.spread[1] * data.map.scale;
  const { amplitude, frequency } = terrain.ripple;
  const peaks = terrain.peaks;
  return (x, z) => {
    const u = (x - center.x) / spreadX;
    const v = (z - center.z) / spreadZ;
    let h = terrain.mountain.height * Math.exp(-(u * u) - v * v);
    h += amplitude * Math.sin(frequency[0] * x) * Math.cos(frequency[1] * z);
    for (const [px, pz, height, radius] of peaks) {
      const dx = x - px;
      const dz = z - pz;
      h += height * Math.exp(-(dx * dx + dz * dz) / (radius * radius));
    }
    return h;
  };
}

/** The road the ground is shaped around: its centerline, heights and bridge raise. */
export interface TerrainRoad {
  readonly centerline: readonly Vec2[];
  readonly elevation: Float64Array;
  readonly bump: Float64Array;
}

export function createTerrain(data: TrackData, road: TerrainRoad): Terrain {
  const natural = naturalHeight(data);
  const terrain = data.terrain;
  if (!terrain) return { natural, height: natural };

  const cells = new Map<string, number[]>();
  const key = (cx: number, cz: number) => cx + ',' + cz;
  road.centerline.forEach((p, i) => {
    if (road.bump[i] >= BRIDGE_BUMP) return;
    const k = key(Math.floor(p.x / HASH_CELL), Math.floor(p.z / HASH_CELL));
    const list = cells.get(k);
    if (list) list.push(i);
    else cells.set(k, [i]);
  });
  const ledge = data.width / 2 + terrain.shelf.extraWidth;
  const { drop, blend } = terrain.shelf;

  const height: HeightField = (x, z) => {
    const hillside = natural(x, z);
    const cx = Math.floor(x / HASH_CELL);
    const cz = Math.floor(z / HASH_CELL);
    let best = Infinity;
    let nearest = -1;
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        const list = cells.get(key(cx + a, cz + b));
        if (!list) continue;
        for (const i of list) {
          const p = road.centerline[i];
          const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
          if (d < best) {
            best = d;
            nearest = i;
          }
        }
      }
    }
    if (nearest < 0) return hillside;
    const distance = Math.sqrt(best);
    const shelf = road.elevation[nearest] - drop;
    if (distance < ledge) return shelf;
    if (distance < ledge + blend) {
      return shelf + (hillside - shelf) * smoothstep((distance - ledge) / blend);
    }
    return hillside;
  };
  return { natural, height };
}
