// Strips and walls that follow a track's centerline, at the road's height.
// The track surface, curbs, braids and bridge are all built from these.

import * as THREE from 'three';
import type { Track } from '../sim/track';

/** Depth-offset units per layer (in steps of the depth buffer's smallest difference). */
const LAYER_OFFSET_UNITS = 2;

export interface StripOptions {
  /** Only the stretch between samples where this is true is drawn. */
  only?: (index: number) => boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /**
   * Draw order among strips stacked a hair apart: higher layers win the depth
   * test even when the camera is far away and depth precision runs out.
   */
  layer?: number;
}

function stripMesh(
  positions: number[],
  colors: number[],
  indices: number[],
  options: StripOptions,
): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const layer = options.layer ?? 0;
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      polygonOffset: layer !== 0,
      polygonOffsetFactor: -layer,
      polygonOffsetUnits: -layer * LAYER_OFFSET_UNITS,
    }),
  );
  mesh.castShadow = options.castShadow ?? false;
  mesh.receiveShadow = options.receiveShadow ?? true;
  return mesh;
}

/** Joins each sample's two vertices to the next sample's, where `only` allows it. */
function joinSamples(n: number, only: StripOptions['only'], indices: number[]): void {
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (only && !(only(i) && only(j))) continue;
    indices.push(2 * i, 2 * j, 2 * i + 1, 2 * i + 1, 2 * j, 2 * j + 1);
  }
}

/**
 * A flat strip from offset `from` to offset `to` (along the normals), `lift`
 * above the road, colored per sample.
 */
export function ribbon(
  track: Track,
  from: number,
  to: number,
  lift: number,
  colorAt: (index: number) => number,
  options: StripOptions = {},
): THREE.Mesh {
  const { centerline, normals, elevation } = track;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const color = new THREE.Color();
  for (let i = 0; i < centerline.length; i++) {
    const p = centerline[i];
    const normal = normals[i];
    const y = elevation[i] + lift;
    positions.push(p.x + normal.x * from, y, p.z + normal.z * from);
    positions.push(p.x + normal.x * to, y, p.z + normal.z * to);
    color.set(colorAt(i));
    colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
  }
  joinSamples(centerline.length, options.only, indices);
  return stripMesh(positions, colors, indices, options);
}

/**
 * An upright strip at `offset` from the centerline, from `bottom(i)` to
 * `top(i)` (world heights), in one color or a color per sample.
 */
export function wall(
  track: Track,
  offset: number,
  top: (index: number) => number,
  bottom: (index: number) => number,
  colorValue: number | ((index: number) => number),
  options: StripOptions = {},
): THREE.Mesh {
  const { centerline, normals } = track;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const color = new THREE.Color();
  for (let i = 0; i < centerline.length; i++) {
    const x = centerline[i].x + normals[i].x * offset;
    const z = centerline[i].z + normals[i].z * offset;
    positions.push(x, top(i), z, x, bottom(i), z);
    color.set(typeof colorValue === 'number' ? colorValue : colorValue(i));
    colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
  }
  joinSamples(centerline.length, options.only, indices);
  return stripMesh(positions, colors, indices, options);
}

/** A row of points every this many centerline samples (about 0.4 units). */
const STRIP_STRIDE = 2;

/** One corner of a strip's cross-section. */
export interface ProfilePoint {
  /** Offset from the centerline along the normals, units. */
  at: number;
  /** Height above the road's base, units. */
  lift: number;
  /** Across the texture, 0 to 1. */
  u: number;
}

export interface ProfileOptions extends StripOptions {
  /** Road covered by one repeat of the texture, units. Stretched a hair so whole repeats fit the lap. */
  tile?: number;
  /** Shade per sample, multiplied with the texture. */
  shade?: (index: number) => number;
  /** Lit like flat ground, so thin slopes along an edge don't show as a dotted line. */
  litFlat?: boolean;
  /** The last point is lit like the one before it, so a steep edge doesn't draw a dark dotted line. */
  softEdge?: boolean;
  /** Ground height to stand on instead of the road's. */
  ground?: (x: number, z: number) => number;
}

/**
 * A strip with a shaped cross-section that follows the whole track (or the
 * samples `only` picks) in a textured material: the road, its curbs and
 * border. The texture's v runs along the road.
 */
export function profileStrip(
  track: Track,
  profile: readonly ProfilePoint[],
  material: THREE.MeshLambertMaterial,
  options: ProfileOptions = {},
): THREE.Mesh {
  const { centerline, normals, elevation, centerLane } = track;
  // Samples lie much closer together than a smooth edge needs.
  const rows: number[] = [];
  for (let i = 0; i < centerline.length; i += STRIP_STRIDE) rows.push(i);
  const n = rows.length;
  const across = profile.length;
  const repeats = Math.max(1, Math.round(centerLane.length / (options.tile ?? 1)));
  const positions = new Float32Array((n + 1) * across * 3);
  const uvs = new Float32Array((n + 1) * across * 2);
  const colors = new Float32Array((n + 1) * across * 3);
  const indices: number[] = [];
  // One extra row closes the lap, so the texture ends where it began.
  for (let row = 0; row <= n; row++) {
    const i = rows[row % n];
    const along = row === n ? 1 : centerLane.cumulative[i] / centerLane.length;
    const shade = options.shade?.(i) ?? 1;
    profile.forEach((point, k) => {
      const at = row * across + k;
      const x = centerline[i].x + normals[i].x * point.at;
      const z = centerline[i].z + normals[i].z * point.at;
      const y = (options.ground ? options.ground(x, z) : elevation[i]) + point.lift;
      positions.set([x, y, z], at * 3);
      uvs.set([point.u, along * repeats], at * 2);
      colors.fill(shade, at * 3, at * 3 + 3);
    });
    if (row === n) continue;
    if (options.only && !(options.only(i) && options.only(rows[(row + 1) % n]))) continue;
    for (let k = 0; k + 1 < across; k++) {
      const a = row * across + k;
      const b = a + across;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (options.softEdge) {
    const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
    // A mirrored profile runs the other way: its steep edge comes first.
    const mirrored = Math.abs(profile[0].at) > Math.abs(profile[across - 1].at);
    const [edge, inner] = mirrored ? [0, 2] : [across - 1, across - 3];
    for (let row = 0; row <= n; row++) {
      const from = row * across + inner;
      for (const to of [edge, (edge + inner) / 2]) {
        normal.setXYZ(row * across + to, normal.getX(from), normal.getY(from), normal.getZ(from));
      }
    }
  }
  if (options.litFlat) {
    // DoubleSide turns a normal over on faces seen from behind, so match the way they are wound.
    const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
    const up = Math.sign(normal.getY(0)) || 1;
    for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, up, 0);
  }
  return layered(geometry, material, options);
}

/** Gives a strip its place in the stack of layers and its shadows. */
function layered(
  geometry: THREE.BufferGeometry,
  material: THREE.MeshLambertMaterial,
  options: StripOptions,
): THREE.Mesh {
  const layer = options.layer ?? 0;
  material.side = THREE.DoubleSide;
  material.polygonOffset = layer !== 0;
  material.polygonOffsetFactor = -layer;
  material.polygonOffsetUnits = -layer * LAYER_OFFSET_UNITS;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = options.castShadow ?? false;
  mesh.receiveShadow = options.receiveShadow ?? true;
  return mesh;
}

/** Rows this far apart make up a decal, units. */
const DECAL_STEP = 0.2;

/** Position on the centerline at a distance round the lap (any sign), with its left normal and height. */
export function roadPoint(
  track: Track,
  distance: number,
): { x: number; z: number; nx: number; nz: number; y: number; index: number } {
  const { cumulative, length } = track.centerLane;
  const n = track.centerline.length;
  const d = ((distance % length) + length) % length;
  let low = 0;
  let high = n - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (cumulative[middle] <= d) low = middle;
    else high = middle - 1;
  }
  const next = (low + 1) % n;
  const end = next === 0 ? length : cumulative[next];
  const t = (d - cumulative[low]) / Math.max(1e-6, end - cumulative[low]);
  const mix = (a: number, b: number) => a + (b - a) * t;
  const a = track.centerline[low];
  const b = track.centerline[next];
  return {
    x: mix(a.x, b.x),
    z: mix(a.z, b.z),
    nx: mix(track.normals[low].x, track.normals[next].x),
    nz: mix(track.normals[low].z, track.normals[next].z),
    y: mix(track.elevation[low], track.elevation[next]),
    index: low,
  };
}

/** A painted patch on the road that bends with it, between two distances and two offsets. */
export function roadDecal(
  track: Track,
  start: number,
  end: number,
  from: number,
  to: number,
  lift: number,
  material: THREE.MeshLambertMaterial,
  layer: number,
): THREE.Mesh {
  const rows = Math.max(1, Math.ceil((end - start) / DECAL_STEP));
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    const p = roadPoint(track, start + (end - start) * v);
    positions.push(p.x + p.nx * from, p.y + lift, p.z + p.nz * from);
    positions.push(p.x + p.nx * to, p.y + lift, p.z + p.nz * to);
    uvs.push(0, v, 1, v);
    if (row < rows) {
      const a = row * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return layered(geometry, material, { layer });
}
