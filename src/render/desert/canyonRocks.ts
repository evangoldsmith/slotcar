// The desert's big rock: the canyon's buttes and the mesas, the natural
// arch over the start straight, the outcrop the sweeper's tunnel is bored
// through, and the ridge the road climbs over at a rock crest. Each is a
// lumpy, layered surface (rock.ts), not a stack of boxes, merged into two
// meshes.

import * as THREE from 'three';
import { chunked } from '../chunks';
import { inSampleRange, nearestSample, roadTunnelRange } from '../../sim/pathTrack';
import { ridgeProfile } from '../../sim/floor';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import type { DesertScenery } from '../../sim/themes/desertData';
import { BUTTE_LAYERS, type Butte } from '../../sim/themes/desertLayout';
import { byDetail } from '../detail';
import {
  boulderGeometry,
  createRockBatch,
  rockNoise,
  roughen,
  sweep,
  type RockBatch,
} from './rock';

/** The darkest layer, added under the track's three rock colors. */
const DEEP_ROCK = 0xb85a36;
/** Buttes sink this far so no gap shows at their foot, units. */
const BUTTE_SINK = 0.6;

/** Points across the arch's spine and around its cross-section. */
const ARCH_SPINE_POINTS = 64;
const ARCH_RING_POINTS = 16;
/** The arch's legs reach this far below the ground, units. */
const ARCH_FOOT_DEPTH = 0.9;

/** Tunnel outcrop: outer reach past the road's edge, height over the roof, units. */
const OUTCROP_REACH = 6.2;
const OUTCROP_OVER_ROOF = 1.6;
/** Points across the tunnel's outer and inner arcs, and samples between rows. */
const OUTCROP_ARC_POINTS = 29;
const OUTCROP_ROW_STEP = 2;
/** Rock pushes out this far at most on the outside, and this far on the inside wall, units. */
const OUTCROP_LUMPS = 2.0;
const BORE_LUMPS = 0.25;

/** Crest ridge: rows every this many samples; road counted raised above this height, units. */
const RIDGE_ROW_STEP = 2;
const RIDGE_MIN_RAISE = 0.03;
/** At the top the ridge reaches this far past the road's edge and stands this high beside it, units. */
const RIDGE_REACH = 6;
/** The rock under the road sits this far below its surface, units. */
const RIDGE_UNDER_ROAD = 0.06;

interface Frame {
  /** A point on the centerline at road height. */
  origin: THREE.Vector3;
  /** Across the road (the track normal), up, and along the road. */
  across: THREE.Vector3;
  along: THREE.Vector3;
}

const UP = new THREE.Vector3(0, 1, 0);

function frameAt(track: Track, i: number): Frame {
  const n = track.centerline.length;
  const p = track.centerline[i];
  const before = track.centerline[(i - 1 + n) % n];
  const after = track.centerline[(i + 1) % n];
  const along = new THREE.Vector3(after.x - before.x, 0, after.z - before.z).normalize();
  return {
    origin: new THREE.Vector3(p.x, track.elevation[i], p.z),
    across: new THREE.Vector3(track.normals[i].x, 0, track.normals[i].z),
    along,
  };
}

/** The point `u` across, `v` up and `w` along from a frame's origin. */
function local(frame: Frame, u: number, v: number, w = 0): THREE.Vector3 {
  return frame.origin
    .clone()
    .addScaledVector(frame.across, u)
    .addScaledVector(UP, v)
    .addScaledVector(frame.along, w);
}

/** Points round a butte and rows up it. */
const BUTTE_AROUND = [22, 14] as const;
const BUTTE_ROWS = [14, 9] as const;
/** The canyon is drawn in squares this wide, units. */
const ROCK_CHUNK = 36;

/**
 * A butte: walls that step in at a few ledges, fluted by weather, over a
 * slope of fallen rock, with a broken rim round a flat top. Never wider than
 * its layout radius by more than a hair, so it stays clear of the road.
 */
export function butteGeometry(butte: Butte, detail = 1): THREE.BufferGeometry {
  const around = Math.round(byDetail(...BUTTE_AROUND) * detail);
  const rows = Math.round(byDetail(...BUTTE_ROWS) * detail);
  const { at, radiusX, radiusZ, height, turn } = butte;
  const seed = at.x * 0.37 + at.z * 0.73;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const lines: THREE.Vector3[][] = [];
  const size = Math.min(radiusX, radiusZ);
  /** Share of the full radius at a share of the way up. */
  const profile = (t: number) => {
    const talus = Math.max(0, 1 - t / 0.2) ** 1.5 * 0.13;
    let steps = 0;
    for (let k = 1; k < BUTTE_LAYERS + 1; k++) {
      const ledge = (k + rockNoise(k * 5, seed, 1, 1) * 0.35) / (BUTTE_LAYERS + 0.8);
      steps += 0.055 * THREE.MathUtils.smoothstep(t, ledge - 0.015, ledge + 0.03);
    }
    return 0.93 + talus - steps - t * 0.1;
  };
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const row: THREE.Vector3[] = [];
    for (let k = 0; k < around; k++) {
      const angle = (k / around) * Math.PI * 2;
      const [cx, cz] = [Math.cos(angle), Math.sin(angle)];
      // Flutes and corners run up the whole wall; smaller lumps vary along it.
      const flute = rockNoise(cx * 2.4 + seed, t * 0.7, cz * 2.4, 1);
      const lump = rockNoise(cx * 5 + seed, t * height * 0.5, cz * 5, 1);
      const corner = Math.abs(Math.cos(angle * 2 + seed)) * 0.05;
      const reach = profile(t) * (1 + flute * 0.11 + corner - 0.02) + lump * 0.035;
      const rim =
        t > 0.9 ? rockNoise(cx * 3 + seed, 4, cz * 3, 1) * 0.05 * height * (t - 0.9) * 10 : 0;
      const x = cx * reach * radiusX;
      const z = cz * reach * radiusZ;
      row.push(
        new THREE.Vector3(
          at.x + x * cos + z * sin,
          -BUTTE_SINK + (height + BUTTE_SINK) * t + rim,
          at.z - x * sin + z * cos,
        ),
      );
    }
    lines.push(row);
  }
  // Over the rim and in to the middle of the top.
  const top = lines[lines.length - 1];
  for (const [share, lift] of [
    [0.93, 0.05],
    [0.6, 0.03],
    [0.02, 0.05],
  ]) {
    lines.push(
      top.map((p) => {
        const x = at.x + (p.x - at.x) * share;
        const z = at.z + (p.z - at.z) * share;
        return new THREE.Vector3(
          x,
          (p.y - height) * share + height + lift * size + rockNoise(x, 2, z, 3) * 0.12 * share,
          z,
        );
      }),
    );
  }
  return sweep(lines, true);
}

/**
 * The natural arch: a spine rising from one foot, over the road and down to
 * the other, swept with a cross-section that is thick at the legs and thinner
 * and deeper over the top, then roughened. Rubble lies around both feet.
 */
function addArch(batch: RockBatch, track: Track, data: TrackData, desert: DesertScenery): void {
  const arch = desert.arch;
  if (!arch) return;
  const frame = frameAt(track, nearestSample(track.centerline, mapToWorld(data, arch.at)));
  frame.origin.y = 0;
  const half = (arch.span / 2) * data.map.scale;
  const legHeight = arch.pillarHeight;
  const spine = new THREE.CatmullRomCurve3(
    [
      [-1.1, -ARCH_FOOT_DEPTH],
      [-1.04, legHeight * 0.35],
      [-0.97, legHeight * 0.8],
      [-0.86, legHeight + half * 0.5],
      [-0.52, legHeight + half * 0.86],
      [0, legHeight + half * 0.97],
      [0.52, legHeight + half * 0.88],
      [0.86, legHeight + half * 0.52],
      [0.96, legHeight * 0.8],
      [1.05, legHeight * 0.35],
      [1.12, -ARCH_FOOT_DEPTH],
    ].map(([u, v]) => new THREE.Vector3(u * half, v, 0)),
  );
  const rows: THREE.Vector3[][] = [];
  for (let k = 0; k <= ARCH_SPINE_POINTS; k++) {
    const t = k / ARCH_SPINE_POINTS;
    const p = spine.getPoint(t);
    const tangent = spine.getTangent(t);
    const inPlane = new THREE.Vector2(-tangent.y, tangent.x);
    // 1 at the feet, 0 over the top.
    const leg = 1 - Math.sin(Math.PI * t);
    const thick = arch.thickness * (0.85 + 0.75 * leg);
    const deep = arch.thickness * 1.6 * (0.95 + 0.4 * leg);
    const row: THREE.Vector3[] = [];
    for (let j = 0; j < ARCH_RING_POINTS; j++) {
      const angle = (j / ARCH_RING_POINTS) * Math.PI * 2;
      const wobble =
        1 +
        rockNoise(p.x * 0.7 + Math.cos(angle) * 1.4, p.y * 0.7, Math.sin(angle) * 1.4, 1.3) * 0.26;
      const u = p.x + inPlane.x * Math.cos(angle) * thick * wobble;
      const v = p.y + inPlane.y * Math.cos(angle) * thick * wobble;
      row.push(local(frame, u, v, Math.sin(angle) * deep * wobble));
    }
    rows.push(row);
  }
  const body = sweep(rows, true);
  roughen(body, 0.35, 1.6);
  batch.add(body);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const u = side * (half + 1.4 + k * 0.7 + rockNoise(k, side, 3, 1) * 0.6);
      const w = rockNoise(k * 2.1, side * 5, 9, 1) * 2.8;
      const size = 0.55 + (0.5 + rockNoise(k, side * 3, 1, 1) * 0.4) * 0.9;
      const p = local(frame, u, size * 0.35, w);
      batch.add(
        boulderGeometry(p.x, p.y, p.z, new THREE.Vector3(size * 1.2, size * 0.8, size), k + side),
      );
    }
  }
}

/**
 * The outcrop over the rock tunnel: rows across the road from one end to the
 * other, each the outcrop's lumpy outside over the top and back down the
 * smooth bore, plus the rock faces round both mouths and boulders on top.
 */
function addOutcrop(batch: RockBatch, track: Track, data: TrackData): void {
  const tunnel = data.tunnel;
  const range = roadTunnelRange(data, track.centerline);
  if (!tunnel || !range) return;
  const n = track.centerline.length;
  const halfWidth = data.width / 2;
  const outerHalf = halfWidth + OUTCROP_REACH;
  const top = tunnel.wallHeight + tunnel.roofThickness + OUTCROP_OVER_ROOF;
  const indices: number[] = [];
  for (let i = range.from; ; i = (i + OUTCROP_ROW_STEP) % n) {
    indices.push(i);
    if (!inSampleRange((i + OUTCROP_ROW_STEP) % n, range)) break;
  }
  if (indices[indices.length - 1] !== range.to) indices.push(range.to);
  const outerRows: THREE.Vector3[][] = [];
  const innerRows: THREE.Vector3[][] = [];
  indices.forEach((i, row) => {
    const frame = frameAt(track, i);
    // The mouths' faces lean back a little, like a cliff the road was cut into.
    const end = Math.min(row, indices.length - 1 - row);
    const lean = end === 0 ? 0.88 : end === 1 ? 0.96 : 1;
    const outer: THREE.Vector3[] = [];
    const inner: THREE.Vector3[] = [];
    for (let j = 0; j < OUTCROP_ARC_POINTS; j++) {
      const s = j / (OUTCROP_ARC_POINTS - 1);
      const c = -Math.cos(Math.PI * s);
      const rise = Math.pow(Math.sin(Math.PI * s), 0.55);
      const base = local(frame, c * outerHalf, -0.4 + rise * top * lean);
      // Big slow swells for the silhouette, small lumps on top of them.
      const swell =
        rockNoise(base.x, 0, base.z, 5) * 0.7 + rockNoise(base.x, base.y, base.z, 1.6) * 0.5;
      const lump = (0.55 + swell) * OUTCROP_LUMPS * Math.min(1, rise * 3);
      outer.push(local(frame, c * (outerHalf + lump * 0.8), -0.4 + rise * (top * lean + lump)));
      const sideways = Math.sign(c) * Math.pow(Math.abs(c), 0.25);
      const up = Math.pow(Math.sin(Math.PI * s), 0.2);
      const bore = local(frame, sideways * tunnel.halfWidth, up * tunnel.wallHeight);
      const push = Math.max(0, rockNoise(bore.x, bore.y, bore.z, 1.2)) * BORE_LUMPS;
      inner.push(
        local(
          frame,
          sideways * (tunnel.halfWidth + push),
          -0.1 + up * (tunnel.wallHeight + 0.1 + push),
        ),
      );
    }
    outerRows.push(outer);
    innerRows.push(inner);
  });
  // Outside then the bore, as one closed profile per row.
  batch.add(
    sweep(
      outerRows.map((outer, k) => [...outer, ...[...innerRows[k]].reverse()]),
      true,
    ),
  );
  for (const k of [0, outerRows.length - 1]) batch.add(sweep([outerRows[k], innerRows[k]]));
  // A few angular blocks half buried along the top.
  indices.forEach((i, row) => {
    if (row % 7 !== 3) return;
    const frame = frameAt(track, i);
    const u = rockNoise(i, 1, 2, 1) * 3;
    const p = local(frame, u, top + 0.6);
    const size = 1.4 + rockNoise(i, 4, 1, 1) * 0.5;
    batch.add(
      boulderGeometry(p.x, p.y, p.z, new THREE.Vector3(size * 1.4, size * 0.8, size * 1.2), i),
    );
  });
  // Rock heaped either side of both mouths, so the outcrop runs on past them.
  for (const [k, outward] of [
    [0, -1],
    [indices.length - 1, 1],
  ] as const) {
    const frame = frameAt(track, indices[k]);
    for (const side of [-1, 1]) {
      for (let m = 0; m < 3; m++) {
        const size = 2.6 - m * 0.6;
        const p = local(
          frame,
          side * (outerHalf - 1.2 + m * 1.6),
          size * 0.35,
          outward * (0.6 + m * 1.3),
        );
        const radii = new THREE.Vector3(size * 1.3, size * (1.1 - m * 0.15), size);
        batch.add(boulderGeometry(p.x, p.y, p.z, radii, indices[k] + m + side));
      }
    }
  }
}

/**
 * The ridge a rock crest climbs over: rock filling the raised road from the
 * ground up, rising in shoulders beside the curbs and falling away in lumpy
 * slopes either side, widest at the top of the crest.
 */
function addCrestRidge(batch: RockBatch, track: Track, data: TrackData): void {
  const n = track.centerline.length;
  const halfWidth = data.width / 2;
  const edge = halfWidth + 1.0;
  for (const crest of data.crests) {
    if (!crest.rock) continue;
    const top = nearestSample(track.centerline, mapToWorld(data, crest.at));
    const peak = track.elevation[top];
    let first = top;
    let last = top;
    while (track.elevation[(first - 1 + n) % n] > RIDGE_MIN_RAISE && top - first < n / 4) first--;
    while (track.elevation[(last + 1) % n] > RIDGE_MIN_RAISE && last - top < n / 4) last++;
    const rows: THREE.Vector3[][] = [];
    for (let k = first; k <= last; k += RIDGE_ROW_STEP) {
      const i = (k + n) % n;
      const frame = frameAt(track, i);
      const road = track.elevation[i];
      const w = Math.min(1, road / peak);
      const side = ridgeProfile(road, peak, edge);
      /** Lumpiness of each point of a side, from the border outward. */
      const lumps = [0, 0.4, 1, 1, 0.2];
      const profile: [number, number, number][] = [
        // across, height, lumpiness; the rock stays just under the road itself
        ...side.map(([u, v], k): [number, number, number] => [-u, v, lumps[k]]).reverse(),
        [0, road, 0],
        ...side.map(([u, v], k): [number, number, number] => [u, v, lumps[k]]),
      ];
      rows.push(
        profile.map(([u, v, lumpiness]) => {
          // Heights here are from the ground; the frame sits at road height.
          const under = Math.abs(u) <= edge ? RIDGE_UNDER_ROAD : 0;
          const p = local(frame, u, v - road);
          const lump =
            (rockNoise(p.x, 0, p.z, 1.4) * 0.8 + rockNoise(p.x, 9, p.z, 3.5) * 0.6) * lumpiness * w;
          return local(frame, u + lump * 0.6, Math.max(-0.3, v - under + lump * 0.7) - road);
        }),
      );
    }
    if (rows.length > 1) batch.add(sweep(rows));
    // Loose boulders spilling down the ridge's flanks.
    for (let k = first; k <= last; k += 4) {
      const i = (k + n) % n;
      const frame = frameAt(track, i);
      const w = Math.min(1, track.elevation[i] / peak);
      for (const side of [-1, 1]) {
        const u = side * (edge + 3 + RIDGE_REACH * 0.55 * w + rockNoise(i, side, 7, 1) * 1.2);
        const size = 0.5 + w * 0.7 + rockNoise(i * 2, side, 1, 1) * 0.25;
        const p = local(frame, u, size * 0.3 - track.elevation[i]);
        batch.add(
          boulderGeometry(
            p.x,
            p.y,
            p.z,
            new THREE.Vector3(size * 1.2, size * 0.75, size),
            i + side,
          ),
        );
      }
    }
  }
}

/**
 * Adds every big rock of the canyon to the scene as two meshes: the buttes,
 * which the table view's camera can pass through, and the rest.
 */
export function addCanyonRocks(
  scene: THREE.Scene,
  track: Track,
  data: TrackData,
  desert: DesertScenery,
  buttes: readonly Butte[],
): void {
  const look = { layers: [DEEP_ROCK, ...desert.rockColors], cap: desert.rockCap };
  const walls = createRockBatch({ ...look, seeThroughInside: true });
  for (const butte of buttes) walls.add(butteGeometry(butte));
  const formations = createRockBatch(look);
  addArch(formations, track, data, desert);
  addOutcrop(formations, track, data);
  addCrestRidge(formations, track, data);
  for (const batch of [walls, formations]) {
    const mesh = batch.build();
    if (mesh) scene.add(chunked(mesh, ROCK_CHUNK));
  }
}
