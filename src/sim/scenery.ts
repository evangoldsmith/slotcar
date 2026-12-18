// Where a JSON track's scenery stands in the world, and how much ground each
// piece covers: trees, rocks and small props, the grandstands, the pit
// garage, the fenced crowds and the lake. On a mountain track trees only grow
// below the tree line and rocks only lie above their height. On a street
// circuit palms, lamps and cafés stand where the data puts them, street lamps
// and trees line the sidewalks, and stands can sit on flat roofs. The renderer draws them here, and
// validate-track checks that none is too close to the road. Everything random
// comes from the seeded generator, so every player sees the same park.

import { crowdLayout, distanceToFence, FAN_ROWS, type CrowdLayout } from './crowds';
import { distanceToFootprint, type Footprint } from './footprint';
import { createRng } from './rng';
import type { Track } from './track';
import type { HeightField } from './terrain';
import { onLand, poolFootprint, townBuildings } from './town';
import { mapToWorld, type TrackData } from './trackData';
import type { Vec2 } from './vec';

export type PropKind =
  | 'pine'
  | 'oak'
  | 'hayBale'
  | 'tent'
  | 'camper'
  | 'flag'
  | 'parkedCar'
  | 'rock'
  | 'weatherStation'
  | 'palm'
  | 'lamp'
  | 'streetTree'
  | 'cafe';

/** Footprint radius of each prop, units (a tree's canopy, a bale's length). */
export const PROP_RADIUS: Record<PropKind, number> = {
  pine: 1.6,
  oak: 1.65,
  hayBale: 1.0,
  tent: 1.3,
  camper: 2.05,
  flag: 0.3,
  parkedCar: 1.2,
  rock: 1,
  weatherStation: 3,
  palm: 1.7,
  lamp: 0.3,
  streetTree: 1.1,
  cafe: 1.5,
};

export interface Prop {
  kind: PropKind;
  at: Vec2;
  /** Size multiplier (trees and rocks). */
  scale: number;
  /** Turn about the vertical axis, radians. */
  turn: number;
  /** Tents: canvas color. */
  color?: string;
}

/** A seated stand. `at` is the front-center of the first row; seats rise along local +z. */
export interface GrandstandLayout extends Footprint {
  width: number;
  /** Height the stand is built on: 0 on the ground, or a roof's height, units. */
  elevation: number;
}

/** The pit garage: `at` is the middle of its open front, which faces local −z. */
export interface PitLayout extends Footprint {
  width: number;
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

export type { CrowdLayout };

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

/** Turns a map-degrees turn into radians. */
const degrees = (turn: number) => (turn * Math.PI) / 180;

function grandstandLayout(
  at: Vec2,
  width: number,
  turn: number,
  elevation: number,
): GrandstandLayout {
  return {
    at,
    turn,
    width,
    elevation,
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

/** Seed for the crowds' generator. */
const CROWD_SEED = 5;

/** Parked cars stand this far apart in a row, units. */
const PARKED_CAR_SPACING = 2.4;

/** Random trees keep at least this far from the lake shore and the grandstand, units. */
const RANDOM_TREE_SPACING = 2;
/** Random trees are scaled between these sizes. */
const RANDOM_TREE_MIN_SCALE = 0.7;
const RANDOM_TREE_SCALE_RANGE = 0.8;
/** The tree field is this much shallower than wide (the map is a landscape oval). */
const RANDOM_TREE_DEPTH_SHARE = 0.87;
/** Tries per tree before giving up on finding a free spot. */
const RANDOM_TREE_TRIES = 8;
/** Tries per rock: most of the field is below the rock line, so it needs many. */
const ROCK_TRIES = 20;
/** Street lamps and trees keep this much room from buildings, fans and other props, units. */
const STREET_FURNITURE_GAP = 0.3;
/** A spot this much closer to the road than the furniture's offset is crowding another stretch of road, units. */
const STREET_FURNITURE_FOLD = 0.1;
/** No street furniture beside road raised more than this (the overpass), units. */
const STREET_FURNITURE_MAX_BUMP = 0.3;
/** Rocks are scaled between these sizes. */
const ROCK_MIN_SCALE = 0.7;
const ROCK_SCALE_RANGE = 1.4;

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

  const town = townBuildings(data);
  const grandstands = s.grandstands.map((stand) =>
    grandstandLayout(
      world(stand.center),
      stand.width,
      degrees(stand.turn),
      stand.roof === null ? 0 : (town[stand.roof]?.height ?? 0),
    ),
  );
  const pits = s.pits ? pitLayout(world(s.pits.center), s.pits.width, degrees(s.pits.turn)) : null;
  const crowdRandom = createRng(CROWD_SEED);
  const crowds = s.crowds.map((line) =>
    crowdLayout(track, world(line.from), world(line.to), crowdRandom, line.fence),
  );
  const pool = poolFootprint(data);
  const buildings: Footprint[] = [
    ...grandstands,
    ...(pits ? [pits] : []),
    ...town,
    ...(pool ? [pool] : []),
  ];

  const props: Prop[] = [];
  const fixed = (kind: PropKind, at: Vec2, scale = 1, color?: string) =>
    props.push({ kind, at, scale, turn: turnFor(at), color });
  for (const p of s.pines) fixed('pine', world(p));
  for (const p of s.oaks) fixed('oak', world(p), 1.1);
  for (const p of s.hayBales) fixed('hayBale', world(p));
  for (const t of s.tents) fixed('tent', world(t.at), 1, t.color);
  if (s.camper) fixed('camper', world(s.camper.at));
  if (s.weatherStation) fixed('weatherStation', world(s.weatherStation.at));
  for (const p of s.flags) fixed('flag', world(p));
  if (s.town) {
    for (const p of s.town.palms) fixed('palm', world(p));
    for (const p of s.town.lamps) fixed('lamp', world(p));
    for (const p of s.town.cafes) fixed('cafe', world(p));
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

  const ground: HeightField = track.terrain.height;
  /** True if the spot is clear of the lake, buildings and crowds. */
  const free = (at: Vec2) =>
    !insideLake(lake, at, RANDOM_TREE_SPACING) &&
    !buildings.some((b) => distanceToFootprint(b, at) < RANDOM_TREE_SPACING) &&
    !crowds.some((crowd) => distanceToFence(crowd, at) < RANDOM_TREE_SPACING + FAN_ROWS);
  /** True if no prop other than a tree stands within reach of a spot. */
  const clearOfProps = (at: Vec2, radius: number) =>
    !props.some(
      (p) =>
        p.kind !== 'pine' &&
        p.kind !== 'oak' &&
        Math.hypot(p.at.x - at.x, p.at.z - at.z) < PROP_RADIUS[p.kind] * p.scale + radius,
    );

  for (const random of s.randomTrees) {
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
      const kind: PropKind = rng() < random.pineShare ? 'pine' : 'oak';
      const turn = rng() * Math.PI * 2;
      if (ground(at.x, at.z) >= random.maxHeight) continue;
      if (distanceToCenterline(track, at) < random.clearance) continue;
      if (!free(at)) continue;
      props.push({ kind, at, scale, turn });
      placed++;
    }
  }

  const rocks = s.rocks;
  if (rocks) {
    const rng = createRng(rocks.seed);
    let placed = 0;
    for (let attempt = 0; attempt < rocks.count * ROCK_TRIES && placed < rocks.count; attempt++) {
      const at = { x: (rng() - 0.5) * rocks.span, z: (rng() - 0.5) * rocks.span };
      const scale = ROCK_MIN_SCALE + rng() * ROCK_SCALE_RANGE;
      const turn = rng() * Math.PI * 2;
      if (ground(at.x, at.z) <= rocks.minHeight) continue;
      if (distanceToCenterline(track, at) < rocks.clearance) continue;
      if (!free(at) || !clearOfProps(at, PROP_RADIUS.rock * scale)) continue;
      props.push({ kind: 'rock', at, scale, turn });
      placed++;
    }
  }
  const furniture = s.town?.streetFurniture;
  if (furniture) {
    const rng = createRng(furniture.seed);
    const lane = track.centerLane;
    const spotFree = (at: Vec2, radius: number) =>
      onLand(data, { x: at.x, z: at.z }) &&
      buildings.every((b) => distanceToFootprint(b, at) >= radius + STREET_FURNITURE_GAP) &&
      crowds.every(
        (crowd) => distanceToFence(crowd, at) >= radius + FAN_ROWS + STREET_FURNITURE_GAP,
      ) &&
      clearOfProps(at, radius + STREET_FURNITURE_GAP) &&
      // Not where the spot crowds another stretch of road (inside a hairpin).
      distanceToCenterline(track, at) >= furniture.offset - STREET_FURNITURE_FOLD;
    for (const side of [1, -1]) {
      let index = 0;
      for (let along = furniture.spacing / 2; along < lane.length; along += furniture.spacing) {
        while (lane.cumulative[index + 1] < along) index++;
        const kind: PropKind = rng() < furniture.treeShare ? 'streetTree' : 'lamp';
        const turn = rng() * Math.PI * 2;
        if (track.bump[index] > STREET_FURNITURE_MAX_BUMP || track.inTunnel[index]) continue;
        const p = track.centerline[index];
        const normal = track.normals[index];
        const at = {
          x: p.x + normal.x * side * furniture.offset,
          z: p.z + normal.z * side * furniture.offset,
        };
        if (!spotFree(at, PROP_RADIUS[kind])) continue;
        props.push({ kind, at, scale: 1, turn });
      }
    }
  }
  return { props, grandstands, pits, crowds, lake };
}
