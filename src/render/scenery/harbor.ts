// The harbor around a street circuit: yachts where the data moors them
// (white hull with a pointed bow and a blue band, cabin with dark windows,
// mast, and a few fans on the aft deck facing the track), smaller boats
// moored off the quay, and bollards along the quay's edge. All solid colors,
// so they go into one mesh. Returns the yacht fans for the shared crowd.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import { onLand } from '../../sim/town';
import type { Vec2 } from '../../sim/vec';
import { createColorBatch, type ColorBatch } from './colorBatch';
import type { FanSpot } from './fans';

/** Hulls float this far into the water's surface, units. */
const HULL_SINK = 0.2;
const HULL_COLOR = 0xffffff;
const BAND_COLOR = 0x3a7bff;
const CABIN_COLOR = 0xe8eef3;
const WINDOW_COLOR = 0x2b3245;
const MAST_COLOR = 0x5b6272;
const YACHT = { length: 3.6, height: 0.8, width: 1.4, mast: 4 };
/** Fans on a yacht's aft deck: how many, and their spacing across it, units. */
const YACHT_FANS = 3;
const YACHT_FAN_SPACING = 0.45;

const BOAT_COLORS = [0xffffff, 0xff5a4e, 0x3a7bff, 0xffd23f, 0x2f8f5b];
const BOAT = { length: 2, height: 0.4, width: 0.8 };
/** Where moored boats are scattered: a band this deep off the shore, units. */
const BOAT_BAND = { near: 1.5, far: 7 };
/** Boats keep this far from yachts and from each other, units. */
const BOAT_SPACING = 3.5;
const BOAT_TRIES = 40;

const BOLLARD_COLOR = 0x2b3245;
const BOLLARD = { radius: 0.12, height: 0.45, spacing: 3, inset: 0.4 };
/** Bollards line the shore only within the map's square plus this margin, map units. */
const SHORE_MAP_MARGIN = 0;

/** Adds a turned box to the batch in the frame of a hull at `at`, turned `turn`. */
function hullBox(
  batch: ColorBatch,
  at: Vec2,
  y: number,
  turn: number,
  local: { x: number; y: number; z: number },
  size: { x: number; y: number; z: number },
  color: number,
  extraTurn = 0,
): void {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  batch.box(
    size.x,
    size.y,
    size.z,
    color,
    at.x + local.x * cos + local.z * sin,
    y + local.y,
    at.z - local.x * sin + local.z * cos,
    turn + extraTurn,
  );
}

function addYacht(batch: ColorBatch, at: Vec2, y: number, turn: number): void {
  const { length, height, width, mast } = YACHT;
  hullBox(batch, at, y, turn, { x: 0, y: 0, z: 0 }, { x: length, y: height, z: width }, HULL_COLOR);
  // A square turned 45° at the front makes the pointed bow.
  const bow = width / Math.SQRT2;
  hullBox(
    batch,
    at,
    y,
    turn,
    { x: length / 2, y: 0, z: 0 },
    { x: bow, y: height, z: bow },
    HULL_COLOR,
    Math.PI / 4,
  );
  hullBox(
    batch,
    at,
    y,
    turn,
    { x: 0, y: 0.1, z: 0 },
    { x: length + 0.02, y: 0.14, z: width + 0.02 },
    BAND_COLOR,
  );
  hullBox(batch, at, y, turn, { x: -0.3, y: 0.7, z: 0 }, { x: 1.8, y: 0.6, z: 1 }, CABIN_COLOR);
  hullBox(
    batch,
    at,
    y,
    turn,
    { x: -0.3, y: 0.78, z: 0 },
    { x: 1.82, y: 0.18, z: 1.02 },
    WINDOW_COLOR,
  );
  hullBox(
    batch,
    at,
    y,
    turn,
    { x: 0.6, y: mast / 2 + 0.4, z: 0 },
    { x: 0.12, y: mast, z: 0.12 },
    MAST_COLOR,
  );
}

function addBoat(batch: ColorBatch, at: Vec2, y: number, turn: number, color: number): void {
  const { length, height, width } = BOAT;
  hullBox(batch, at, y, turn, { x: 0, y: 0, z: 0 }, { x: length, y: height, z: width }, color);
  const bow = width / Math.SQRT2;
  hullBox(
    batch,
    at,
    y,
    turn,
    { x: length / 2, y: 0, z: 0 },
    { x: bow, y: height, z: bow },
    color,
    Math.PI / 4,
  );
  hullBox(batch, at, y, turn, { x: -0.2, y: 0.35, z: 0 }, { x: 0.5, y: 0.3, z: 0.5 }, CABIN_COLOR);
}

/** The point on the centerline nearest `at`. */
function nearestOnTrack(track: Track, at: Vec2): Vec2 {
  let best = track.centerline[0];
  let bestDistance = Infinity;
  for (const p of track.centerline) {
    const d = (p.x - at.x) ** 2 + (p.z - at.z) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = p;
    }
  }
  return best;
}

/** Shore edges of the land polygon inside the map, as world segments with their seaward normal. */
function shoreEdges(data: TrackData): { a: Vec2; b: Vec2; out: Vec2 }[] {
  const polygon = data.scenery.town?.land.polygon ?? [];
  const size = data.map.size;
  const inside = ([x, y]: readonly [number, number]) =>
    x >= -SHORE_MAP_MARGIN &&
    x <= size + SHORE_MAP_MARGIN &&
    y >= -SHORE_MAP_MARGIN &&
    y <= size + SHORE_MAP_MARGIN;
  const clamp = ([x, y]: readonly [number, number]): [number, number] => [
    Math.min(size, Math.max(0, x)),
    Math.min(size, Math.max(0, y)),
  ];
  const edges: { a: Vec2; b: Vec2; out: Vec2 }[] = [];
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i];
    const q = polygon[(i + 1) % polygon.length];
    // Only edges that touch the map: the far-away corners just close the shape.
    if (!inside(p) && !inside(q)) continue;
    const a = mapToWorld(data, clamp(p));
    const b = mapToWorld(data, clamp(q));
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < 1) continue;
    const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    let out = { x: (b.z - a.z) / length, z: -(b.x - a.x) / length };
    if (onLand(data, { x: middle.x + out.x, z: middle.z + out.z })) out = { x: -out.x, z: -out.z };
    // Keep only edges with water on one side (not the map's own border).
    if (onLand(data, { x: middle.x + out.x, z: middle.z + out.z })) continue;
    edges.push({ a, b, out });
  }
  return edges;
}

export function addHarbor(scene: THREE.Scene, track: Track, data: TrackData): FanSpot[] {
  const town = data.scenery.town;
  if (!town) return [];
  const batch = createColorBatch();
  const fans: FanSpot[] = [];
  const hullY = town.water.level - HULL_SINK + YACHT.height / 2;
  const yachts = town.yachts.map((y) => ({ at: mapToWorld(data, y.at), turn: y.rotation }));

  for (const { at, turn } of yachts) {
    addYacht(batch, at, hullY, turn);
    // Fans on the aft deck, facing the track.
    const road = nearestOnTrack(track, at);
    const facing = Math.atan2(at.x - road.x, at.z - road.z);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    for (let k = 0; k < YACHT_FANS; k++) {
      const lx = -YACHT.length / 2 + 0.35;
      const lz = (k - (YACHT_FANS - 1) / 2) * YACHT_FAN_SPACING;
      fans.push({
        x: at.x + lx * cos + lz * sin,
        y: hullY + YACHT.height / 2,
        z: at.z - lx * sin + lz * cos,
        facing,
      });
    }
  }

  const shore = shoreEdges(data);
  if (town.boats && shore.length > 0) {
    const random = createRng(town.boats.seed);
    const boats: Vec2[] = [];
    const total = shore.reduce((sum, e) => sum + Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z), 0);
    for (let tries = 0; tries < town.boats.count * BOAT_TRIES; tries++) {
      if (boats.length >= town.boats.count) break;
      // A spot along the shore, chosen by length, then out into the water.
      let along = random() * total;
      const off = BOAT_BAND.near + random() * (BOAT_BAND.far - BOAT_BAND.near);
      const color = BOAT_COLORS[Math.floor(random() * BOAT_COLORS.length)];
      const skew = (random() - 0.5) * 0.5;
      const edge =
        shore.find((e) => {
          const length = Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z);
          if (along <= length) return true;
          along -= length;
          return false;
        }) ?? shore[0];
      const length = Math.hypot(edge.b.x - edge.a.x, edge.b.z - edge.a.z);
      const share = Math.min(1, along / length);
      const at = {
        x: edge.a.x + (edge.b.x - edge.a.x) * share + edge.out.x * off,
        z: edge.a.z + (edge.b.z - edge.a.z) * share + edge.out.z * off,
      };
      if (onLand(data, at)) continue;
      const crowded = [...boats, ...yachts.map((y) => y.at)].some(
        (b) => Math.hypot(b.x - at.x, b.z - at.z) < BOAT_SPACING,
      );
      if (crowded) continue;
      boats.push(at);
      // Moored alongside: lying along the quay, give or take.
      const turn = -Math.atan2(edge.b.z - edge.a.z, edge.b.x - edge.a.x) + skew;
      addBoat(batch, at, town.water.level - HULL_SINK + BOAT.height / 2, turn, color);
    }
  }

  const bollard = new THREE.CylinderGeometry(
    BOLLARD.radius,
    BOLLARD.radius * 1.2,
    BOLLARD.height,
    8,
  );
  const matrix = new THREE.Matrix4();
  for (const { a, b, out } of shore) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const count = Math.floor(length / BOLLARD.spacing);
    for (let k = 0; k <= count; k++) {
      const share = count === 0 ? 0.5 : k / count;
      const x = a.x + (b.x - a.x) * share - out.x * BOLLARD.inset;
      const z = a.z + (b.z - a.z) * share - out.z * BOLLARD.inset;
      if (!onLand(data, { x, z })) continue;
      batch.add(bollard, BOLLARD_COLOR, matrix.makeTranslation(x, BOLLARD.height / 2, z));
    }
  }
  bollard.dispose();

  const mesh = batch.build();
  if (mesh) scene.add(mesh);
  return fans;
}
