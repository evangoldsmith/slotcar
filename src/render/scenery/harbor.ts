// The harbor around a street circuit: motor yachts where the data moors them
// (with a few fans on the aft deck facing the track), sailing, fishing and
// motorboats moored off the quay, jetties, bollards, ladders and life rings
// along the edge, a lighthouse on a rocky breakwater, buoys, sailing boats
// out at sea and gulls overhead. Returns the yacht fans for the shared crowd
// and the step that moves the boats and gulls.

import * as THREE from 'three';
import { chunked } from '../chunks';
import { createRng } from '../../sim/rng';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import { onLand } from '../../sim/town';
import type { Vec2 } from '../../sim/vec';
import { fishingBoatShape, motorboatShape, sailboatShape, YACHT_HULL, yachtShape } from './boats';
import { createColorBatch, type ColorBatch } from './colorBatch';
import type { FanSpot } from './fans';
import { plant } from './foliage';
import { addCopies, standing, type Copy } from './instances';
import { shapeMaterial, shapeOf } from './shapes';

/** Fans on a yacht: spots along and across its deck, units, and their height over the water. */
const YACHT_FANS: readonly (readonly [number, number, number])[] = [
  [-1.75, -0.45, 0.58],
  [-1.8, 0, 0.58],
  [-1.72, 0.45, 0.58],
  [-1.35, -0.2, 1.22],
  [-1.3, 0.25, 1.22],
  [1.75, -0.2, 0.9],
  [1.65, 0.25, 0.9],
];

const BOAT_COLORS = [0xe4e1d6, 0xd9473a, 0x2f6fe0, 0xe9b92c, 0x2f8f5b];
/** Where moored boats are scattered: a band this deep off the shore, units. */
const BOAT_BAND = { near: 1.7, far: 9 };
/** This many times the data's boats are moored; the water has room for them. */
const BOAT_SHARE = 2.6;
/** Boats keep this far from yachts and from each other, units. */
const BOAT_SPACING = 3.4;
const YACHT_SPACING = 4.6;
const BOAT_TRIES = 60;

/** Bollards, and every so many of them a ladder or a life ring, this far in from the edge, units. */
const BOLLARD = { spacing: 3, inset: 0.4 };
const LADDER_EVERY = 4;
/** Bollards line the shore only within the map's square plus this margin, map units. */
const SHORE_MAP_MARGIN = 0;
/** Wooden jetties: how far they reach out, their width and the least distance between them, units. */
const JETTY = { reach: 9.5, width: 1.1, spacing: 15 };
/** The breakwater off the map's sea corner: its points, map units, and the lighthouse at its end. */
const BREAKWATER: readonly (readonly [number, number])[] = [
  [700, 610],
  [748, 660],
  [790, 720],
  [806, 790],
];
const SAILS_AT_SEA = 9;
const GULLS = 14;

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

/** Rocks piled along the breakwater, and the lighthouse at its end. */
function addBreakwater(
  scene: THREE.Scene,
  batch: ColorBatch,
  data: TrackData,
  level: number,
): void {
  const random = createRng(53);
  const line = BREAKWATER.map((p) => mapToWorld(data, p));
  const rocks: Copy[] = [];
  for (let k = 0; k + 1 < line.length; k++) {
    const [a, b] = [line[k], line[k + 1]];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
    for (let d = 0; d < length; d += 0.55) {
      for (let j = 0; j < 4; j++) {
        const side = (random() - 0.5) * 5;
        const size = 1.1 + random() * 1.3;
        rocks.push({
          matrix: standing(
            a.x + ux * d - uz * side,
            level - 0.35 - Math.abs(side) * 0.12 + random() * 0.25,
            a.z + uz * d + ux * side,
            random() * 6,
            [size, size * 0.95, size],
          ),
          tint: new THREE.Color().setScalar(0.8 + random() * 0.3),
        });
      }
    }
    batch.box(
      1.5,
      0.3,
      length + 0.8,
      0x9a958a,
      (a.x + b.x) / 2,
      level + 0.95,
      (a.z + b.z) / 2,
      Math.atan2(ux, uz),
    );
  }
  addCopies(scene, plant('stoneB'), shapeMaterial(), rocks, {
    castShadow: true,
    receiveShadow: true,
  });

  const end = line[line.length - 1];
  const foot = level + 1;
  const stage = (
    radius: number,
    top: number,
    height: number,
    y: number,
    color: number,
    sides = 16,
  ) =>
    batch.add(
      new THREE.CylinderGeometry(top, radius, height, sides),
      color,
      new THREE.Matrix4().makeTranslation(end.x, foot + y + height / 2, end.z),
    );
  stage(2.6, 2.4, 0.7, -0.3, 0x8d877a);
  for (let k = 0; k < 6; k++) {
    const wide = 1.35 - k * 0.1;
    stage(wide, wide - 0.1, 1.35, 0.4 + k * 1.35, k % 2 ? 0xd6d3c8 : 0xc8382e);
  }
  stage(1.15, 1.15, 0.16, 8.5, 0x2b3245);
  stage(0.62, 0.62, 1.1, 8.66, 0xffe9a0, 8);
  stage(0.85, 0.05, 0.8, 9.76, 0xc8382e, 12);
  stage(0.05, 0.05, 0.7, 10.5, 0x2b3245, 6);
  for (let k = 0; k < 12; k++) {
    const around = (k / 12) * Math.PI * 2;
    batch.box(
      0.05,
      0.6,
      0.05,
      0x2b3245,
      end.x + Math.cos(around) * 1.08,
      foot + 8.95,
      end.z + Math.sin(around) * 1.08,
    );
    batch.box(
      0.6,
      0.05,
      0.05,
      0x2b3245,
      end.x + Math.cos(around + 0.26) * 1.05,
      foot + 9.22,
      end.z + Math.sin(around + 0.26) * 1.05,
      -around - 0.26 + Math.PI / 2,
    );
  }
  for (const [k, h] of [
    [0.3, 2.2],
    [1.4, 4.4],
    [2.6, 6.4],
  ]) {
    batch.box(
      0.34,
      0.55,
      0.12,
      0x2b3245,
      end.x + Math.sin(k) * -1.15,
      foot + h,
      end.z + Math.cos(k) * -1.15,
      k,
    );
  }
  // The keeper's hut.
  batch.box(1.7, 1.2, 1.4, 0xd6d3c8, end.x - 2.1, foot + 0.6, end.z - 1.2, 0.5);
  batch.box(2, 0.18, 1.7, 0xb0553a, end.x - 2.1, foot + 1.28, end.z - 1.2, 0.5);
}

/** A plank jetty from the quay at `from`, out along `out`. */
function addJetty(batch: ColorBatch, from: Vec2, out: Vec2, level: number): void {
  const turn = Math.atan2(out.x, out.z);
  const top = -0.12;
  const planks = Math.round(JETTY.reach / 0.4);
  for (let k = 0; k < planks; k++) {
    const d = (k + 0.5) * 0.4 - 0.3;
    batch.box(
      JETTY.width,
      0.07,
      0.36,
      k % 3 ? 0x94714c : 0x856342,
      from.x + out.x * d,
      top,
      from.z + out.z * d,
      turn,
    );
  }
  for (let d = 1.2; d < JETTY.reach; d += 2.6) {
    for (const side of [-1, 1]) {
      const off = side * (JETTY.width / 2 + 0.05);
      batch.box(
        0.16,
        1.7,
        0.16,
        0x5f452e,
        from.x + out.x * d + out.z * off,
        level + 0.45,
        from.z + out.z * d - out.x * off,
        turn,
      );
      batch.box(
        0.18,
        0.08,
        0.18,
        0xd6d3c8,
        from.x + out.x * d + out.z * off,
        level + 1.32,
        from.z + out.z * d - out.x * off,
        turn,
      );
    }
  }
}

/** A gull with its wings out, seen from both sides. */
function gullShape(): THREE.BufferGeometry {
  const wing = (side: number, lift: number) => {
    const g = new THREE.BufferGeometry();
    const tip = [side * 0.62, lift, 0.12];
    const mid = [side * 0.3, lift + 0.09, -0.04];
    const p = [
      [0, 0, -0.1],
      mid,
      [0, 0, 0.12],
      mid,
      tip,
      [side * 0.3, lift * 0.8, 0.12],
      [0, 0, 0.12],
      mid,
      [side * 0.3, lift * 0.8, 0.12],
    ];
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([...p, ...[...p].reverse()].flat(), 3),
    );
    return g;
  };
  return shapeOf([
    { geometry: wing(1, 0.1), color: 0xb9c0c8, top: 0xe2e4e4 },
    { geometry: wing(-1, 0.1), color: 0xb9c0c8, top: 0xe2e4e4 },
    {
      geometry: new THREE.ConeGeometry(0.075, 0.5, 5),
      color: 0xdcdcd8,
      at: [0, 0, 0],
      turn: [-Math.PI / 2, 0, 0],
    },
  ]);
}

export function addHarbor(
  scene: THREE.Scene,
  track: Track,
  data: TrackData,
): { fans: FanSpot[]; update: (time: number) => void } {
  const town = data.scenery.town;
  if (!town) return { fans: [], update: () => {} };
  const level = town.water.level;
  const batch = createColorBatch();
  const fans: FanSpot[] = [];
  const material = shapeMaterial();
  const shadows = { castShadow: true, receiveShadow: true };
  const yachts = town.yachts.map((y) => ({ at: mapToWorld(data, y.at), turn: y.rotation }));

  addCopies(
    scene,
    yachtShape(),
    material,
    yachts.map(({ at, turn }) => ({ matrix: standing(at.x, level, at.z, turn) })),
    shadows,
  );
  for (const { at, turn } of yachts) {
    const road = nearestOnTrack(track, at);
    const facing = Math.atan2(at.x - road.x, at.z - road.z);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    for (const [lx, lz, h] of YACHT_FANS) {
      fans.push({
        x: at.x + lx * cos + lz * sin,
        y: level + h,
        z: at.z - lx * sin + lz * cos,
        facing,
      });
    }
  }

  const shore = shoreEdges(data);
  const taken: { at: Vec2; radius: number }[] = yachts.map(({ at }) => ({
    at,
    radius: YACHT_SPACING * (YACHT_HULL.length / 5.2),
  }));
  // Jetties where the quay is long enough and no yacht lies in the way.
  for (const { a, b, out } of shore) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    for (let d = JETTY.spacing * 0.5; d < length - 2; d += JETTY.spacing) {
      const from = { x: a.x + ((b.x - a.x) * d) / length, z: a.z + ((b.z - a.z) * d) / length };
      const spots = [2, 5, 8].map((r) => ({ x: from.x + out.x * r, z: from.z + out.z * r }));
      if (
        spots.some(
          (p) => onLand(data, p) || taken.some((t) => Math.hypot(t.at.x - p.x, t.at.z - p.z) < 3.4),
        )
      )
        continue;
      addJetty(batch, from, out, level);
      for (const p of spots) taken.push({ at: p, radius: 1.75 });
    }
  }

  const moored: Record<'motor' | 'fishing' | 'sail', Copy[]> = { motor: [], fishing: [], sail: [] };
  if (town.boats && shore.length > 0) {
    const random = createRng(town.boats.seed);
    const wanted = Math.round(town.boats.count * BOAT_SHARE);
    const total = shore.reduce((sum, e) => sum + Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z), 0);
    let placed = 0;
    for (let tries = 0; tries < wanted * BOAT_TRIES && placed < wanted; tries++) {
      // A spot along the shore, chosen by length, then out into the water.
      let along = random() * total;
      const off = BOAT_BAND.near + random() * (BOAT_BAND.far - BOAT_BAND.near);
      const color = BOAT_COLORS[Math.floor(random() * BOAT_COLORS.length)];
      const skew = (random() - 0.5) * 0.4;
      const pick = random();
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
      if (taken.some((b) => Math.hypot(b.at.x - at.x, b.at.z - at.z) < b.radius + 0.9)) continue;
      taken.push({ at, radius: BOAT_SPACING - 0.9 });
      placed++;
      // Moored alongside: lying along the quay, give or take.
      const turn =
        -Math.atan2(edge.b.z - edge.a.z, edge.b.x - edge.a.x) +
        skew +
        (random() < 0.5 ? Math.PI : 0);
      const matrix = standing(at.x, level, at.z, turn);
      if (pick < 0.45) moored.motor.push({ matrix, tint: new THREE.Color(color) });
      else if (pick < 0.7) moored.fishing.push({ matrix });
      else moored.sail.push({ matrix });
    }
  }
  addCopies(scene, motorboatShape(), material, moored.motor, shadows);
  addCopies(scene, fishingBoatShape(), material, moored.fishing, shadows);
  addCopies(scene, sailboatShape(false, 0xd6d6d0), material, moored.sail, shadows);

  // Along the quay's edge: a stone coping, bollards with rope round them, ladders and life rings.
  const bollards: Copy[] = [];
  for (const { a, b, out } of shore) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const turn = -Math.atan2(b.z - a.z, b.x - a.x);
    batch.box(
      length,
      0.1,
      0.5,
      0x8f8571,
      (a.x + b.x) / 2 - out.x * 0.22,
      0.04,
      (a.z + b.z) / 2 - out.z * 0.22,
      turn,
    );
    const count = Math.floor(length / BOLLARD.spacing);
    for (let k = 0; k <= count; k++) {
      const share = count === 0 ? 0.5 : k / count;
      const x = a.x + (b.x - a.x) * share - out.x * BOLLARD.inset;
      const z = a.z + (b.z - a.z) * share - out.z * BOLLARD.inset;
      if (!onLand(data, { x, z })) continue;
      bollards.push({ matrix: standing(x, 0.05, z, k) });
      if (k % LADDER_EVERY !== 2) continue;
      const [ex, ez] = [x + out.x * (BOLLARD.inset + 0.08), z + out.z * (BOLLARD.inset + 0.08)];
      const face = Math.atan2(out.x, out.z);
      for (const side of [-0.2, 0.2]) {
        batch.box(
          0.05,
          1.2,
          0.05,
          0xb7bdc6,
          ex + out.z * side + out.z * 0.9,
          -0.3,
          ez - out.x * side - out.x * 0.9,
          face,
        );
      }
      for (let r = 0; r < 4; r++) {
        batch.box(
          0.4,
          0.04,
          0.05,
          0xb7bdc6,
          ex + out.z * 0.9,
          0.15 - r * 0.28,
          ez - out.x * 0.9,
          face,
        );
      }
    }
  }
  addCopies(
    scene,
    shapeOf([
      {
        geometry: new THREE.CylinderGeometry(0.12, 0.17, 0.4, 8),
        color: 0x2b3245,
        at: [0, 0.2, 0],
      },
      {
        geometry: new THREE.CylinderGeometry(0.19, 0.19, 0.1, 8),
        color: 0x3a4356,
        at: [0, 0.42, 0],
      },
      {
        geometry: new THREE.TorusGeometry(0.17, 0.035, 4, 9),
        color: 0xb79a68,
        at: [0, 0.14, 0],
        turn: [Math.PI / 2, 0, 0],
      },
      {
        geometry: new THREE.TorusGeometry(0.165, 0.035, 4, 9),
        color: 0xa88a58,
        at: [0, 0.21, 0],
        turn: [Math.PI / 2, 0.4, 0],
      },
    ]),
    material,
    bollards,
    shadows,
  );

  addBreakwater(scene, batch, data, level);
  const mesh = batch.build();
  if (mesh) scene.add(chunked(mesh, 40));

  // At sea: buoys that bob, sailing boats that drift past, and gulls circling over the quay.
  const size = data.map.size * data.map.scale;
  const random = createRng(59);
  const single = shapeMaterial();
  const afloat: { object: THREE.Object3D; x: number; z: number; drift: number; phase: number }[] =
    [];
  const sailColors = [0xd6d6d0, 0x2f6fd0, 0xc23a2c];
  const canvases = [0xd9d4c4, 0xd9d4c4, 0xd8783a];
  const sails = sailColors.map((color, i) => sailboatShape(true, color, canvases[i]));
  for (let k = 0; k < SAILS_AT_SEA; k++) {
    const object = new THREE.Mesh(sails[k % sails.length], single);
    const scale = 1.3 + random() * 0.7;
    object.scale.setScalar(scale);
    object.rotation.y = -Math.PI / 2 + (random() - 0.5) * 0.9 + (k % 2 ? Math.PI : 0);
    const x = size * (0.78 + random() * 1.5);
    const z = -size * 0.7 + (k / SAILS_AT_SEA) * size * 2.2;
    afloat.push({
      object,
      x,
      z,
      drift: (k % 2 ? -1 : 1) * (0.35 + random() * 0.3),
      phase: random() * 6,
    });
    scene.add(object);
  }
  const buoy = shapeOf([
    {
      geometry: new THREE.CylinderGeometry(0.42, 0.42, 0.34, 10),
      color: 0xc8382e,
      at: [0, 0.05, 0],
    },
    {
      geometry: new THREE.ConeGeometry(0.3, 1.0, 8),
      color: 0xc8382e,
      top: 0xe05a44,
      at: [0, 0.7, 0],
    },
    { geometry: new THREE.CylinderGeometry(0.2, 0.24, 0.16, 8), color: 0xe0ddd2, at: [0, 0.7, 0] },
    { geometry: new THREE.SphereGeometry(0.1, 6, 5), color: 0xffe9a0, at: [0, 1.26, 0] },
  ]);
  for (let k = 0; k < 6; k++) {
    const object = new THREE.Mesh(buoy, single);
    afloat.push({
      object,
      x: size * (0.62 + (k % 2) * 0.09),
      z: -size * 0.35 + k * size * 0.17,
      drift: 0,
      phase: k * 1.3,
    });
    scene.add(object);
  }
  const gulls = new THREE.InstancedMesh(gullShape(), shapeMaterial(), GULLS);
  gulls.frustumCulled = false;
  scene.add(gulls);
  const paths = Array.from({ length: GULLS }, () => ({
    x: size * (0.3 + random() * 0.4),
    z: size * (random() - 0.4) * 0.9,
    radius: 5 + random() * 12,
    height: 8 + random() * 8,
    speed: (0.16 + random() * 0.14) * (random() < 0.5 ? -1 : 1),
    phase: random() * 6,
  }));
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const reach = size * 2.2;
  const update = (time: number) => {
    for (const { object, x, z, drift, phase } of afloat) {
      const along =
        drift === 0 ? 0 : ((((time * drift + z + reach) % reach) + reach) % reach) - reach * 0.4;
      object.position.set(x, level + Math.sin(time * 0.9 + phase) * 0.06, drift === 0 ? z : along);
      object.rotation.x = Math.sin(time * 0.7 + phase) * 0.05;
      object.rotation.z = Math.sin(time * 0.8 + phase * 2) * 0.04;
    }
    paths.forEach((path, i) => {
      const around = path.phase + time * path.speed;
      const heading = -around + (path.speed > 0 ? Math.PI : 0);
      const flap =
        1 +
        Math.sin(time * 7 + path.phase * 4) * Math.max(0, Math.sin(time * 0.6 + path.phase)) * 1.6;
      matrix.compose(
        at.set(
          path.x + Math.cos(around) * path.radius,
          path.height + Math.sin(time * 0.4 + path.phase),
          path.z + Math.sin(around) * path.radius,
        ),
        turned.setFromEuler(euler.set(0, heading, path.speed > 0 ? -0.3 : 0.3)),
        scale.set(1.1, 1.1 * flap, 1.1),
      );
      gulls.setMatrixAt(i, matrix);
    });
    gulls.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { fans, update };
}
