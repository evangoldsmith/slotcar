// The floor a tumbling car lands on, matched to what is drawn: the road's
// surface with its border (bridge decks included, across their whole width),
// the hillside as the triangles the renderer draws, the rug and the lower
// floorboards around it in the Living Room, and the rock ridge under a desert
// crest. Used by the crash physics and by the soft spot under a car.

import { DECK_MIN_BUMP, ROAD_BORDER, ROAD_SURFACE_LIFT } from './tuning';
import type { Lane } from './lane';
import type { HeightField } from './terrain';
import { mapToWorld, type TrackData } from './trackData';
import type { Vec2 } from './vec';

/**
 * Height of the floor at a point, units. A bridge higher than
 * `above` is overhead (the car is under it), so it doesn't count.
 */
export type Floor = (x: number, z: number, above: number) => number;

/** Flat ground at height 0. */
export const FLAT_FLOOR: Floor = () => 0;

/** The road the floor follows: samples of the centerline with their heights. */
export interface FloorRoad {
  readonly centerline: readonly Vec2[];
  readonly normals: readonly Vec2[];
  readonly elevation: Float64Array;
  readonly bump: Float64Array;
  readonly centerLane: Lane;
}

/** Road samples are hashed in cells this big (more than half the road), units. */
const CELL = 4;
/** A point belongs to a road sample if it is at most this far along the road from it, units. */
const ALONG_REACH = 0.5;

/**
 * The hillside as drawn: the renderer samples the height field on a grid of
 * squares, each split into two flat triangles (see render/environments/terrainMesh.ts).
 */
export function triangulated(height: HeightField, size: number, segments: number): HeightField {
  const step = size / segments;
  const heights = new Float64Array((segments + 1) ** 2).fill(NaN);
  const corner = (ix: number, iz: number): number => {
    const k = iz * (segments + 1) + ix;
    if (Number.isNaN(heights[k])) heights[k] = height(ix * step - size / 2, iz * step - size / 2);
    return heights[k];
  };
  return (x, z) => {
    const u = (x + size / 2) / step;
    const v = (z + size / 2) / step;
    const ix = Math.floor(u);
    const iz = Math.floor(v);
    if (ix < 0 || iz < 0 || ix >= segments || iz >= segments) return height(x, z);
    const fx = u - ix;
    const fz = v - iz;
    const right = corner(ix + 1, iz);
    const near = corner(ix, iz + 1);
    if (fx + fz <= 1) {
      const far = corner(ix, iz);
      return far + (right - far) * fx + (near - far) * fz;
    }
    const last = corner(ix + 1, iz + 1);
    return last + (near - last) * (1 - fx) + (right - last) * (1 - fz);
  };
}

/** Rock beside a crest: how far it reaches past the border and how high its shoulders stand at the top, units. */
const RIDGE_REACH = 6;
const RIDGE_SHOULDER = 1.0;
/** The ridge's foot is sunk this far into the ground, units. */
const RIDGE_FOOT = -0.3;

/**
 * One side of the ridge under a rock crest, from the border outward, as
 * [distance from the centerline, height] where the road is `road` high and
 * the crest's top is `peak` high, units.
 */
export function ridgeProfile(road: number, peak: number, edge: number): [number, number][] {
  const share = Math.min(1, road / peak);
  const reach = edge + 0.8 + RIDGE_REACH * Math.pow(share, 0.7);
  const shoulder = RIDGE_SHOULDER * share;
  return [
    [edge, road],
    [edge + 0.5, road + shoulder * 0.6],
    [edge + (reach - edge) * 0.25, road + shoulder],
    [edge + (reach - edge) * 0.6, road * 0.5 + shoulder * 0.5],
    [reach, RIDGE_FOOT],
  ];
}

/** Height of a ridge this far from the centerline; the ground (0) past its foot. */
function ridgeHeight(profile: readonly [number, number][], across: number): number {
  for (let k = 1; k < profile.length; k++) {
    const [from, low] = profile[k - 1];
    const [to, high] = profile[k];
    if (across <= to) return Math.max(0, low + ((high - low) * (across - from)) / (to - from));
  }
  return 0;
}

/** The ground off the road. */
function groundOf(data: TrackData, terrain: HeightField): HeightField {
  if (data.terrain) {
    const { size, segments } = data.terrain.mesh.inner;
    return triangulated(terrain, size, segments);
  }
  const room = data.scenery.room;
  if (!room) return terrain;
  const [left, top, across, down] = room.rug.rect;
  const a = mapToWorld(data, [left, top]);
  const b = mapToWorld(data, [left + across, top + down]);
  const { floorLevel } = room.room;
  return (x, z) => (x >= a.x && x <= b.x && z >= a.z && z <= b.z ? 0 : floorLevel);
}

/** Per road sample, the height of the rock crest it climbs (0 away from one); null if the track has none. */
function ridgePeaks({ centerline, elevation, centerLane }: FloorRoad, data: TrackData | null) {
  const rocks = data?.crests.filter((crest) => crest.rock) ?? [];
  if (!data || rocks.length === 0) return null;
  const peaks = new Float64Array(centerline.length);
  for (const crest of rocks) {
    const at = mapToWorld(data, crest.at);
    const distances = centerline.map((p) => Math.hypot(p.x - at.x, p.z - at.z));
    const top = distances.indexOf(Math.min(...distances));
    for (let i = 0; i < peaks.length; i++) {
      const along = Math.abs(centerLane.cumulative[i] - centerLane.cumulative[top]);
      if (Math.min(along, centerLane.length - along) < crest.length * data.map.scale) {
        peaks[i] = elevation[top];
      }
    }
  }
  return peaks;
}

export function createFloor(
  road: FloorRoad,
  width: number,
  terrain: HeightField,
  data: TrackData | null,
): Floor {
  const { centerline, normals, elevation, bump, centerLane } = road;
  const ground = data ? groundOf(data, terrain) : terrain;
  const edge = width / 2 + ROAD_BORDER;
  const peaks = ridgePeaks(road, data);

  const cells = new Map<string, number[]>();
  const key = (cx: number, cz: number) => cx + ',' + cz;
  centerline.forEach((p, i) => {
    const k = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
    const list = cells.get(k);
    if (list) list.push(i);
    else cells.set(k, [i]);
  });
  /** Cells searched either way: enough for a ridge's foot where there is one, else for the road's edge. */
  const reach = Math.ceil((peaks ? edge + 0.8 + RIDGE_REACH : edge) / CELL);

  return (x, z, above) => {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    // At a crossover two roads pass here: the nearest sample of the bridge and of the rest.
    const nearest = [-1, -1];
    const best = [Infinity, Infinity];
    for (let a = -reach; a <= reach; a++) {
      for (let b = -reach; b <= reach; b++) {
        for (const i of cells.get(key(cx + a, cz + b)) ?? []) {
          const pass = bump[i] >= DECK_MIN_BUMP ? 1 : 0;
          const d = (centerline[i].x - x) ** 2 + (centerline[i].z - z) ** 2;
          if (d < best[pass]) {
            best[pass] = d;
            nearest[pass] = i;
          }
        }
      }
    }
    let floor = ground(x, z);
    for (const i of nearest) {
      if (i < 0) continue;
      const dx = x - centerline[i].x;
      const dz = z - centerline[i].z;
      const normal = normals[i];
      const across = Math.abs(dx * normal.x + dz * normal.z);
      const along = dz * normal.x - dx * normal.z;
      if (Math.abs(along) > ALONG_REACH) continue;
      const surface = elevation[i] + centerLane.slope[i] * along + ROAD_SURFACE_LIFT;
      if (across <= edge) {
        // Only a bridge can be overhead; any other road is always underfoot.
        if (surface <= above || bump[i] < DECK_MIN_BUMP) floor = Math.max(floor, surface);
      } else if (peaks && peaks[i] > 0 && elevation[i] > 0) {
        floor = Math.max(floor, ridgeHeight(ridgeProfile(elevation[i], peaks[i], edge), across));
      }
    }
    return floor;
  };
}
