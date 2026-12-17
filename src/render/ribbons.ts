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
