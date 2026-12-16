// Where a JSON track's scenery stands in the world, and how much ground each
// piece covers: trees and small props, the grandstands, the pit garage, the
// fenced crowds and the lake. The renderer draws them here, and
// validate-track checks that none is too close to the road. Everything random
// comes from the seeded generator, so every player sees the same park.

import { distanceToFootprint, type Footprint } from './footprint';
import { createRng } from './rng';
import type { Track } from './track';
import { mapToWorld, type TrackData } from './trackData';
import type { Vec2 } from './vec';

export type PropKind =
  | 'pine'
  | 'oak'
  | 'hayBale'
  | 'tent'
  | 'camper'
  | 'tireStack'
  | 'flag'
  | 'marshalPost'
  | 'parkedCar';

/** Footprint radius of each prop, units (a tree's canopy, a bale's length). */
export const PROP_RADIUS: Record<PropKind, number> = {
  pine: 1.6,
  oak: 1.65,
  hayBale: 1.0,
  tent: 1.3,
  camper: 2.05,
  tireStack: 0.45,
  flag: 0.3,
  marshalPost: 0.9,
  parkedCar: 1.2,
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

/** A seated stand. `at` is the front-center of the first row; seats rise along local +z. */
export interface GrandstandLayout extends Footprint {
  width: number;
}

/** The pit garage: `at` is the middle of its open front, which faces local −z. */
export interface PitLayout extends Footprint {
  width: number;
}

/** Standing fans behind a fence. */
export interface CrowdLayout {
  from: Vec2;
  to: Vec2;
  fans: Vec2[];
  /** Turn that has the fans face the track, radians. */
  facing: number;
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

/** In front of the garage: pit lane depth, then the pit wall's thickness, units. */
export const PIT_LANE_DEPTH = 2.4;
export const PIT_WALL_DEPTH = 0.35;
/** Depth of the garage building, units. */
export const PIT_GARAGE_DEPTH = 3.4;

export interface Scenery {
  props: Prop[];
  grandstands: GrandstandLayout[];
  pits: PitLayout | null;
  crowds: CrowdLayout[];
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

function insideLake(lake: Lake | null, at: Vec2, margin: number): boolean {
  if (!lake) return false;
  const u = (at.x - lake.center.x) / (lake.radiusX + margin);
  const v = (at.z - lake.center.z) / (lake.radiusZ + margin);
  return u * u + v * v < 1;
}

/** Points around the lake's shore, for clearance checks. */
const SHORE_SAMPLES = 72;

/** Shortest distance from the track's centerline to the lake's shore, units. */
export function lakeClearance(track: Track, lake: Lake): number {
  let best = Infinity;
  for (let i = 0; i < SHORE_SAMPLES; i++) {
    const angle = (i / SHORE_SAMPLES) * Math.PI * 2;
    const shore = {
      x: lake.center.x + Math.cos(angle) * lake.radiusX,
      z: lake.center.z + Math.sin(angle) * lake.radiusZ,
    };
    best = Math.min(best, distanceToCenterline(track, shore));
  }
  return best;
}

function distanceToSegment(at: Vec2, from: Vec2, to: Vec2): number {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const share = Math.max(
    0,
    Math.min(1, ((at.x - from.x) * dx + (at.z - from.z) * dz) / (dx * dx + dz * dz)),
  );
  return Math.hypot(at.x - (from.x + dx * share), at.z - (from.z + dz * share));
}

/** Turns a map-degrees turn into radians. */
const degrees = (turn: number) => (turn * Math.PI) / 180;

function grandstandLayout(at: Vec2, width: number, turn: number): GrandstandLayout {
  return {
    at,
    turn,
    width,
    minX: -(width + GRANDSTAND_ROOF_EXTRA_WIDTH) / 2,
    maxX: (width + GRANDSTAND_ROOF_EXTRA_WIDTH) / 2,
    // The roof is centered over the middle row.
    minZ: GRANDSTAND_ROW_DEPTH - GRANDSTAND_ROOF_DEPTH / 2,
    maxZ: GRANDSTAND_ROW_DEPTH + GRANDSTAND_ROOF_DEPTH / 2,
  };
}

function pitLayout(at: Vec2, width: number, turn: number): PitLayout {
  return {
    at,
    turn,
    width,
    minX: -width / 2,
    maxX: width / 2,
    minZ: -(PIT_LANE_DEPTH + PIT_WALL_DEPTH),
    maxZ: PIT_GARAGE_DEPTH,
  };
}

/** Crowd fans stand this far apart along the fence, and rows this far apart, units. */
const FAN_SPACING = 0.8;
const FAN_ROW_DEPTH = 0.85;
/** The first row stands this far behind the fence, units. */
const FAN_FIRST_ROW = 0.7;
const FAN_ROWS = 2;
/** Chance a spot has a fan, and how far each wanders from its spot, units. */
const FAN_FILL_CHANCE = 0.8;
const FAN_JITTER = 0.25;
/** Seed for the crowds' generator. */
const CROWD_SEED = 5;

function crowdLayout(track: Track, from: Vec2, to: Vec2, random: () => number): CrowdLayout {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const along = { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
  // Fans stand on the side of the fence away from the road.
  let back = { x: -along.z, z: along.x };
  const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
  const probe = (side: Vec2) =>
    distanceToCenterline(track, { x: middle.x + side.x * 2, z: middle.z + side.z * 2 });
  if (probe(back) < probe({ x: -back.x, z: -back.z })) back = { x: -back.x, z: -back.z };
  const fans: Vec2[] = [];
  for (let row = 0; row < FAN_ROWS; row++) {
    const depth = FAN_FIRST_ROW + row * FAN_ROW_DEPTH;
    for (let step = FAN_SPACING / 2; step < length; step += FAN_SPACING) {
      if (random() >= FAN_FILL_CHANCE) continue;
      const offset = step + (random() - 0.5) * FAN_JITTER + (row % 2) * (FAN_SPACING / 2);
      const sideways = depth + (random() - 0.5) * FAN_JITTER;
      fans.push({
        x: from.x + along.x * offset + back.x * sideways,
        z: from.z + along.z * offset + back.z * sideways,
      });
    }
  }
  return { from, to, fans, facing: Math.atan2(back.x, back.z) };
}

/** Parked cars stand this far apart in a row, units. */
const PARKED_CAR_SPACING = 2.4;
/** Stacked tyres stand this far apart along a tyre wall, units. */
const TIRE_STACK_SPACING = 0.9;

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

  const grandstands = s.grandstands.map((stand) =>
    grandstandLayout(world(stand.center), stand.width, degrees(stand.turn)),
  );
  const pits = s.pits ? pitLayout(world(s.pits.center), s.pits.width, degrees(s.pits.turn)) : null;
  const crowdRandom = createRng(CROWD_SEED);
  const crowds = s.crowds.map((line) =>
    crowdLayout(track, world(line.from), world(line.to), crowdRandom),
  );
  const buildings: Footprint[] = [...grandstands, ...(pits ? [pits] : [])];

  const props: Prop[] = [];
  const fixed = (kind: PropKind, at: Vec2, scale = 1, color?: string) =>
    props.push({ kind, at, scale, turn: turnFor(at), color });
  for (const p of s.pines) fixed('pine', world(p));
  for (const p of s.oaks) fixed('oak', world(p), 1.1);
  for (const p of s.hayBales) fixed('hayBale', world(p));
  for (const t of s.tents) fixed('tent', world(t.at), 1, t.color);
  if (s.camper) fixed('camper', world(s.camper.at));
  for (const p of s.flags) fixed('flag', world(p));
  for (const p of s.marshalPosts) fixed('marshalPost', world(p));
  for (const wall of s.tireWalls) {
    const from = world(wall.from);
    const to = world(wall.to);
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const stacks = Math.max(1, Math.round(length / TIRE_STACK_SPACING));
    for (let i = 0; i <= stacks; i++) {
      const share = i / stacks;
      fixed('tireStack', {
        x: from.x + (to.x - from.x) * share,
        z: from.z + (to.z - from.z) * share,
      });
    }
  }
  for (const row of s.parkedCars) {
    const start = world(row.at);
    const turn = degrees(row.turn);
    for (let i = 0; i < row.count; i++) {
      const at = {
        x: start.x + Math.cos(turn) * PARKED_CAR_SPACING * i,
        z: start.z - Math.sin(turn) * PARKED_CAR_SPACING * i,
      };
      props.push({ kind: 'parkedCar', at, scale: 1, turn });
    }
  }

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
      if (buildings.some((b) => distanceToFootprint(b, at) < RANDOM_TREE_SPACING)) continue;
      const nearCrowd = crowds.some(
        (crowd) => distanceToSegment(at, crowd.from, crowd.to) < RANDOM_TREE_SPACING + FAN_ROWS,
      );
      if (nearCrowd) continue;
      props.push({ kind, at, scale, turn });
      placed++;
    }
  }
  return { props, grandstands, pits, crowds, lake };
}
