// Where a JSON track's props stand in the world, and how much ground each
// covers. The renderer draws them here, and validate-track checks that none
// is too close to the road. Random trees are placed with the seeded
// generator, so every player sees the same woods.

import { createRng } from './rng';
import type { Track } from './track';
import { mapToWorld, type TrackData } from './trackData';
import type { Vec2 } from './vec';

export type PropKind = 'pine' | 'oak' | 'hayBale' | 'tent' | 'camper';

/** Footprint radius of each prop, units (a tree's canopy, a bale's length). */
export const PROP_RADIUS: Record<PropKind, number> = {
  pine: 1.6,
  oak: 1.65,
  hayBale: 1.0,
  tent: 1.3,
  camper: 2.05,
};

export interface Prop {
  kind: PropKind;
  at: Vec2;
  /** Size multiplier (trees only). */
  scale: number;
  /** Turn about the vertical axis, radians. */
  turn: number;
  /** Tents: canvas color. */
  color?: string;
}

/**
 * The grandstand's footprint: an axis-aligned box from its front-center
 * point. The seats rise away from the track (+z); the roof overhangs both sides.
 */
export interface GrandstandLayout {
  /** Front-center of the first row, world. */
  at: Vec2;
  width: number;
  /** Footprint relative to `at`, units. */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Grandstand rows: depth of each row and how many rows, units. */
export const GRANDSTAND_ROW_DEPTH = 1.6;
export const GRANDSTAND_ROWS = 3;
/** The roof is this much wider than the seats and this deep, units. */
export const GRANDSTAND_ROOF_EXTRA_WIDTH = 1;
export const GRANDSTAND_ROOF_DEPTH = 6.4;

export interface Lake {
  center: Vec2;
  radiusX: number;
  radiusZ: number;
}

export interface Scenery {
  props: Prop[];
  grandstand: GrandstandLayout | null;
  lake: Lake | null;
}

/** Turn for fixed props, from their position, so it is stable without a generator. */
function turnFor(at: Vec2): number {
  return (((at.x * 12.9898 + at.z * 78.233) % 6.283) + 6.283) % 6.283;
}

/** Shortest distance from a point to the track's centerline, units. */
export function distanceToCenterline(track: Track, at: Vec2): number {
  let best = Infinity;
  for (const p of track.centerline) best = Math.min(best, Math.hypot(p.x - at.x, p.z - at.z));
  return best;
}

/** Shortest distance from the centerline to a grandstand's footprint, units. */
export function distanceToGrandstand(track: Track, stand: GrandstandLayout): number {
  let best = Infinity;
  for (const p of track.centerline) {
    const dx = Math.max(stand.at.x + stand.minX - p.x, 0, p.x - (stand.at.x + stand.maxX));
    const dz = Math.max(stand.at.z + stand.minZ - p.z, 0, p.z - (stand.at.z + stand.maxZ));
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

function insideLake(lake: Lake | null, at: Vec2, margin: number): boolean {
  if (!lake) return false;
  const u = (at.x - lake.center.x) / (lake.radiusX + margin);
  const v = (at.z - lake.center.z) / (lake.radiusZ + margin);
  return u * u + v * v < 1;
}

function insideGrandstand(stand: GrandstandLayout | null, at: Vec2, margin: number): boolean {
  if (!stand) return false;
  return (
    at.x > stand.at.x + stand.minX - margin &&
    at.x < stand.at.x + stand.maxX + margin &&
    at.z > stand.at.z + stand.minZ - margin &&
    at.z < stand.at.z + stand.maxZ + margin
  );
}

/** Random trees keep at least this far from the lake shore and the grandstand, units. */
const RANDOM_TREE_SPACING = 2;
/** Random trees are this share of pines; the rest are oaks. */
const RANDOM_PINE_SHARE = 0.6;
/** Random trees are scaled between these sizes. */
const RANDOM_TREE_MIN_SCALE = 0.7;
const RANDOM_TREE_SCALE_RANGE = 0.8;
/** The tree field is this much shallower than wide (the map is a landscape oval). */
const RANDOM_TREE_DEPTH_SHARE = 0.87;
/** Tries per tree before giving up on finding a free spot. */
const RANDOM_TREE_TRIES = 8;

export function buildScenery(data: TrackData, track: Track): Scenery {
  const s = data.scenery;
  const world = (p: readonly [number, number]) => mapToWorld(data, p);

  const lake: Lake | null = s.lake
    ? {
        center: world(s.lake.center),
        radiusX: s.lake.radii[0] * data.map.scale,
        radiusZ: s.lake.radii[1] * data.map.scale,
      }
    : null;

  const grandstand: GrandstandLayout | null = s.grandstand
    ? {
        at: world(s.grandstand.center),
        width: s.grandstand.width,
        minX: -(s.grandstand.width + GRANDSTAND_ROOF_EXTRA_WIDTH) / 2,
        maxX: (s.grandstand.width + GRANDSTAND_ROOF_EXTRA_WIDTH) / 2,
        // The roof is centered over the middle row.
        minZ: GRANDSTAND_ROW_DEPTH - GRANDSTAND_ROOF_DEPTH / 2,
        maxZ: GRANDSTAND_ROW_DEPTH + GRANDSTAND_ROOF_DEPTH / 2,
      }
    : null;

  const props: Prop[] = [];
  const fixed = (kind: PropKind, at: Vec2, scale = 1, color?: string) =>
    props.push({ kind, at, scale, turn: turnFor(at), color });
  for (const p of s.pines) fixed('pine', world(p));
  for (const p of s.oaks) fixed('oak', world(p), 1.1);
  for (const p of s.hayBales) fixed('hayBale', world(p));
  for (const t of s.tents) fixed('tent', world(t.at), 1, t.color);
  if (s.camper) fixed('camper', world(s.camper.at));

  const random = s.randomTrees;
  if (random) {
    const rng = createRng(random.seed);
    let placed = 0;
    for (
      let attempt = 0;
      attempt < random.count * RANDOM_TREE_TRIES && placed < random.count;
      attempt++
    ) {
      const at = {
        x: (rng() - 0.5) * random.span,
        z: (rng() - 0.5) * random.span * RANDOM_TREE_DEPTH_SHARE,
      };
      const scale = RANDOM_TREE_MIN_SCALE + rng() * RANDOM_TREE_SCALE_RANGE;
      const kind: PropKind = rng() < RANDOM_PINE_SHARE ? 'pine' : 'oak';
      const turn = rng() * Math.PI * 2;
      if (distanceToCenterline(track, at) < random.clearance) continue;
      if (insideLake(lake, at, RANDOM_TREE_SPACING)) continue;
      if (insideGrandstand(grandstand, at, RANDOM_TREE_SPACING)) continue;
      props.push({ kind, at, scale, turn });
      placed++;
    }
  }
  return { props, grandstand, lake };
}
