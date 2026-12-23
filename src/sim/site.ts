// A map of the free ground around a track, in small squares: how far each is
// from the road and whether something already stands there. Extra scenery
// asks it for room before it is placed and claims what it uses, so crowds,
// boards and stalls never land on the road, in a building or in each other.

import { distanceToFootprint, type Footprint } from './footprint';
import { PROP_RADIUS, type Scenery } from './scenery';
import type { Track } from './track';
import type { Vec2 } from './vec';

/** Side of one square, units. */
const CELL = 0.5;
/** The map reaches this far past the track's own bounds, units. */
const MARGIN = 45;
/** Distances to the road are kept up to this far; beyond it counts as far away, units. */
const ROAD_REACH = 26;
/** Buildings and the lake keep this much room around them, units. */
const BUILDING_GAP = 0.6;
const LAKE_GAP = 0.5;
/** Standing crowds from the track's data are this deep behind their fence, units. */
const CROWD_DEPTH = 2.3;

export interface Circle {
  at: Vec2;
  radius: number;
}

export interface SiteOptions {
  /** Things the shared scenery doesn't know of: rides, rocks, furniture. */
  circles?: readonly Circle[];
  footprints?: readonly Footprint[];
  /** True where nothing may stand, such as water. */
  closed?: (x: number, z: number) => boolean;
}

export interface Site {
  /** Distance to the nearest road, units; ROAD_REACH or more when far. */
  roadDistance(x: number, z: number): number;
  /** True if a circle here is clear of everything but the road. */
  isFree(x: number, z: number, radius: number): boolean;
  /** Marks a circle as taken. */
  claim(x: number, z: number, radius: number): void;
  readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export function createSite(track: Track, scenery: Scenery, options: SiteOptions = {}): Site {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of track.centerline) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  minX -= MARGIN;
  maxX += MARGIN;
  minZ -= MARGIN;
  maxZ += MARGIN;
  const columns = Math.ceil((maxX - minX) / CELL);
  const rows = Math.ceil((maxZ - minZ) / CELL);
  const taken = new Uint8Array(columns * rows);
  const road = new Float32Array(columns * rows).fill(ROAD_REACH * ROAD_REACH);

  /** Runs `each` over the squares within `reach` of a point, with the squared distance to it. */
  const around = (at: Vec2, reach: number, each: (cell: number, squared: number) => void) => {
    const c0 = Math.max(0, Math.floor((at.x - reach - minX) / CELL));
    const c1 = Math.min(columns - 1, Math.floor((at.x + reach - minX) / CELL));
    const r0 = Math.max(0, Math.floor((at.z - reach - minZ) / CELL));
    const r1 = Math.min(rows - 1, Math.floor((at.z + reach - minZ) / CELL));
    for (let r = r0; r <= r1; r++) {
      const dz = minZ + (r + 0.5) * CELL - at.z;
      for (let c = c0; c <= c1; c++) {
        const dx = minX + (c + 0.5) * CELL - at.x;
        each(r * columns + c, dx * dx + dz * dz);
      }
    }
  };
  // Every few samples is plenty: they lie much closer together than a square is wide.
  for (let i = 0; i < track.centerline.length; i += 3) {
    around(track.centerline[i], ROAD_REACH, (cell, squared) => {
      if (squared < road[cell]) road[cell] = squared;
    });
  }
  const claim = (at: Vec2, radius: number) =>
    around(at, radius, (cell, squared) => {
      if (squared <= radius * radius) taken[cell] = 1;
    });

  const footprints: Footprint[] = [
    ...scenery.grandstands,
    ...(scenery.pits ? [scenery.pits] : []),
    ...(options.footprints ?? []),
  ];
  for (const footprint of footprints) {
    const reach =
      Math.hypot(
        Math.max(Math.abs(footprint.minX), Math.abs(footprint.maxX)),
        Math.max(Math.abs(footprint.minZ), Math.abs(footprint.maxZ)),
      ) + BUILDING_GAP;
    around(footprint.at, reach, (cell) => {
      const x = minX + ((cell % columns) + 0.5) * CELL;
      const z = minZ + (Math.floor(cell / columns) + 0.5) * CELL;
      if (distanceToFootprint(footprint, { x, z }) < BUILDING_GAP) taken[cell] = 1;
    });
  }
  for (const prop of scenery.props) claim(prop.at, PROP_RADIUS[prop.kind] * prop.scale * 0.8);
  for (const crowd of scenery.crowds) {
    for (const fan of crowd.fans) claim(fan.at, 0.6);
    for (const corner of crowd.fence) claim(corner, crowd.fenced ? CROWD_DEPTH * 0.4 : 0.4);
  }
  for (const circle of options.circles ?? []) claim(circle.at, circle.radius);
  const lake = scenery.lake;
  if (lake || options.closed) {
    for (let r = 0; r < rows; r++) {
      const z = minZ + (r + 0.5) * CELL;
      for (let c = 0; c < columns; c++) {
        const x = minX + (c + 0.5) * CELL;
        const wet =
          lake &&
          ((x - lake.center.x) / (lake.radiusX + LAKE_GAP)) ** 2 +
            ((z - lake.center.z) / (lake.radiusZ + LAKE_GAP)) ** 2 <
            1;
        if (wet || options.closed?.(x, z)) taken[r * columns + c] = 1;
      }
    }
  }

  const cellAt = (x: number, z: number) => {
    const c = Math.floor((x - minX) / CELL);
    const r = Math.floor((z - minZ) / CELL);
    return c < 0 || r < 0 || c >= columns || r >= rows ? -1 : r * columns + c;
  };
  return {
    bounds: { minX, maxX, minZ, maxZ },
    roadDistance(x, z) {
      const cell = cellAt(x, z);
      return cell < 0 ? ROAD_REACH : Math.sqrt(road[cell]);
    },
    isFree(x, z, radius) {
      if (cellAt(x, z) < 0) return false;
      let free = true;
      around({ x, z }, Math.max(radius, CELL * 0.75), (cell) => {
        if (taken[cell]) free = false;
      });
      return free;
    },
    claim(x, z, radius) {
      claim({ x, z }, radius);
    },
  };
}
