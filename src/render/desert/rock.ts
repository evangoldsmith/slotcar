// Natural-looking red rock for the desert: a smooth seeded noise to make
// surfaces lumpy, sweeps that turn rows of points into a surface, and paint
// that colors every face by its height (horizontal sandstone layers) and
// slope (pale, sun-bleached tops). Every rock piece is merged into one
// vertex-colored mesh, so the whole canyon costs a handful of draw calls.

import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** A stable pseudo-random value in [0, 1) for an integer lattice point. */
function hash(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const fade = (t: number) => t * t * (3 - 2 * t);

/** Smooth value noise in [-1, 1], one bump per unit. */
function valueNoise(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const w = fade(z - zi);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const corner = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
  const value = lerp(
    lerp(lerp(corner(0, 0, 0), corner(1, 0, 0), u), lerp(corner(0, 1, 0), corner(1, 1, 0), u), v),
    lerp(lerp(corner(0, 0, 1), corner(1, 0, 1), u), lerp(corner(0, 1, 1), corner(1, 1, 1), u), v),
    w,
  );
  return value * 2 - 1;
}

/** Two octaves of noise, features about `size` units across, in about [-1, 1]. */
export function rockNoise(x: number, y: number, z: number, size = 2.5): number {
  const f = 1 / size;
  return (
    valueNoise(x * f, y * f, z * f) * 0.7 +
    valueNoise(x * f * 2.3 + 17, y * f * 2.3, z * f * 2.3) * 0.3
  );
}

/**
 * Pushes every vertex by noise, `amount` units at most, each axis from its
 * own noise. `weight` scales the push per vertex (0 keeps a vertex still).
 */
export function roughen(
  geometry: THREE.BufferGeometry,
  amount: number,
  size = 2.5,
  weight: (p: THREE.Vector3) => number = () => 1,
): void {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const k = amount * weight(p);
    if (k === 0) continue;
    position.setXYZ(
      i,
      p.x + rockNoise(p.x, p.y, p.z, size) * k,
      p.y + rockNoise(p.x + 31, p.y, p.z, size) * k * 0.6,
      p.z + rockNoise(p.x, p.y, p.z + 57, size) * k,
    );
  }
  position.needsUpdate = true;
}

/**
 * A surface through rows of points: point j of each row joins point j of
 * the next. `wrap` joins each row's last point back to its first.
 */
export function sweep(rows: readonly THREE.Vector3[][], wrap = false): THREE.BufferGeometry {
  const across = rows[0].length;
  const positions: number[] = [];
  for (const row of rows) for (const p of row) positions.push(p.x, p.y, p.z);
  const indices: number[] = [];
  const columns = wrap ? across : across - 1;
  for (let r = 0; r < rows.length - 1; r++) {
    for (let j = 0; j < columns; j++) {
      const a = r * across + j;
      const b = r * across + ((j + 1) % across);
      const c = (r + 1) * across + j;
      const d = (r + 1) * across + ((j + 1) % across);
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** Colors for sandstone: layers from bottom to top and the pale color of flat tops. */
export interface RockPalette {
  layers: readonly THREE.ColorRepresentation[];
  cap: THREE.ColorRepresentation;
  /** Height of each layer, units. */
  layerHeight: number;
}

/**
 * Collects rock pieces. Each is given flat faces, colored by its layer and
 * how flat it faces up, and all are merged into one mesh.
 */
export interface RockBatch {
  add(geometry: THREE.BufferGeometry): void;
  build(): THREE.Mesh | null;
}

/** Faces whose normal points up more than this are bleached toward the cap color. */
const CAP_NORMAL_Y = 0.72;
/** Small per-face shade variation, so neighbors in a layer differ a little. */
const FACE_SHADE = 0.07;

export function createRockBatch(palette: RockPalette): RockBatch {
  const pieces: THREE.BufferGeometry[] = [];
  const layers = palette.layers.map((c) => new THREE.Color(c));
  const cap = new THREE.Color(palette.cap);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const color = new THREE.Color();
  return {
    add(geometry) {
      const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      for (const name of Object.keys(flat.attributes)) {
        if (name !== 'position') flat.deleteAttribute(name);
      }
      flat.computeVertexNormals();
      const position = flat.getAttribute('position') as THREE.BufferAttribute;
      const colors = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i += 3) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i + 1);
        c.fromBufferAttribute(position, i + 2);
        normal.subVectors(c, b).cross(edge.subVectors(a, b)).normalize();
        const y = (a.y + b.y + c.y) / 3;
        const x = (a.x + b.x + c.x) / 3;
        const z = (a.z + b.z + c.z) / 3;
        // Layers wobble a little so they read as rock, not paint.
        const band = Math.floor((y + rockNoise(x, 0, z, 6) * 0.5) / palette.layerHeight);
        color.copy(layers[((band % layers.length) + layers.length) % layers.length]);
        if (normal.y > CAP_NORMAL_Y)
          color.lerp(cap, (normal.y - CAP_NORMAL_Y) / (1 - CAP_NORMAL_Y));
        color.multiplyScalar(1 + rockNoise(x * 3, y * 3, z * 3, 1) * FACE_SHADE);
        for (let k = 0; k < 3; k++) colors.set([color.r, color.g, color.b], (i + k) * 3);
      }
      flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      pieces.push(flat);
      geometry.dispose();
    },
    build() {
      if (pieces.length === 0) return null;
      const merged = mergeBufferGeometries(pieces);
      for (const piece of pieces) piece.dispose();
      pieces.length = 0;
      if (!merged) return null;
      const mesh = new THREE.Mesh(
        merged,
        new THREE.MeshLambertMaterial({
          vertexColors: true,
          flatShading: true,
          side: THREE.DoubleSide,
        }),
      );
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    },
  };
}

/** A lumpy boulder: a low-poly ball squashed to these radii, at (x, y, z). */
export function boulderGeometry(
  x: number,
  y: number,
  z: number,
  radii: THREE.Vector3,
  turn: number,
  detail = 1,
): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  geometry.scale(radii.x, radii.y, radii.z);
  geometry.rotateY(turn);
  geometry.translate(x, y, z);
  roughen(geometry, Math.min(radii.x, radii.y, radii.z) * 0.35, Math.max(0.6, radii.x));
  return geometry;
}
