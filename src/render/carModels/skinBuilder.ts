// Collects the triangles of many car parts into one mesh for the car's shared
// material (carSkin.ts): each corner gets its part's color and finish, corners
// that are the same are stored once, and triangles too thin to see are dropped.

import * as THREE from 'three';
import { FINISH_ATTRIBUTE } from './carSkin';

/** Corners are the same when their places round to the same step, units, and their directions nearly match. */
const PLACE_STEPS = 1e4;
const SAME_DIRECTION = 1 - 1e-6;
/** Room for a coordinate in a corner's key: places from -5 to 5 units. */
const KEY_RANGE = 2 ** 17;
/** Triangles whose doubled area, squared, is below this are too thin to see. */
const TINY_AREA = 1e-16;

export interface PartLook {
  color: THREE.Color;
  /** 0 is matte. */
  shininess: number;
  /** 1 is unlit. */
  glow: number;
  /** Every triangle is shaded flat, whatever the normals say. */
  flat: boolean;
  /** Both sides of each triangle show. */
  twoSided: boolean;
}

export interface SkinBuilder {
  /** Adds a part's triangles, moved by `placement`. */
  add(part: THREE.BufferGeometry, placement: THREE.Matrix4, look: PartLook): void;
  /** Everything added so far, or null if that is nothing. */
  build(): THREE.BufferGeometry | null;
}

export function createSkinBuilder(): SkinBuilder {
  const positions: number[] = [];
  const normals: number[] = [];
  const looks: { from: number; look: PartLook }[] = [];
  const indices: number[] = [];

  /** Finds or adds a corner. `known` holds the current part's corners by place. */
  const corner = (known: Map<number, number[]>, p: THREE.Vector3, n: THREE.Vector3): number => {
    const key =
      ((Math.round(p.x * PLACE_STEPS) + KEY_RANGE / 2) * KEY_RANGE +
        (Math.round(p.y * PLACE_STEPS) + KEY_RANGE / 2)) *
        KEY_RANGE +
      (Math.round(p.z * PLACE_STEPS) + KEY_RANGE / 2);
    let here = known.get(key);
    if (!here) known.set(key, (here = []));
    for (const i of here) {
      const alike = normals[i * 3] * n.x + normals[i * 3 + 1] * n.y + normals[i * 3 + 2] * n.z;
      if (alike > SAME_DIRECTION) return i;
    }
    const added = positions.length / 3;
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    here.push(added);
    return added;
  };

  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const n = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [ab, ac, face] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const triangle = (known: Map<number, number[]>, order: readonly number[]): void => {
    const [a, b, c] = order.map((i) => corner(known, p[i], n[i]));
    if (a !== b && b !== c && c !== a) indices.push(a, b, c);
  };

  return {
    add(part, placement, look) {
      looks.push({ from: positions.length / 3, look });
      const known = new Map<number, number[]>();
      const position = part.getAttribute('position') as THREE.BufferAttribute;
      const normal = part.getAttribute('normal') as THREE.BufferAttribute;
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(placement);
      // A part mirrored by a negative scale has its triangles turned over.
      const order = placement.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
      const count = part.index ? part.index.count : position.count;
      for (let first = 0; first < count; first += 3) {
        for (let i = 0; i < 3; i++) {
          const from = part.index ? part.index.getX(first + order[i]) : first + order[i];
          p[i].fromBufferAttribute(position, from).applyMatrix4(placement);
          if (!look.flat) n[i].fromBufferAttribute(normal, from).applyNormalMatrix(normalMatrix);
        }
        face.crossVectors(ab.subVectors(p[1], p[0]), ac.subVectors(p[2], p[0]));
        if (face.lengthSq() < TINY_AREA) continue;
        if (look.flat) {
          face.normalize();
          for (const each of n) each.copy(face);
        }
        triangle(known, [0, 1, 2]);
        if (!look.twoSided) continue;
        for (const each of n) each.negate();
        triangle(known, [0, 2, 1]);
      }
    },

    build() {
      if (indices.length === 0) return null;
      const count = positions.length / 3;
      const color = new Uint8Array(count * 4);
      const finish = new Uint8Array(count * 4);
      looks.forEach(({ from, look }, i) => {
        const end = i + 1 < looks.length ? looks[i + 1].from : count;
        const [r, g, b] = look.color.toArray().map((channel) => Math.round(channel * 255));
        for (let at = from * 4; at < end * 4; at += 4) {
          color[at] = r;
          color[at + 1] = g;
          color[at + 2] = b;
          color[at + 3] = 255;
          finish[at] = look.shininess;
          finish[at + 1] = look.glow;
        }
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(color, 4, true));
      geometry.setAttribute(FINISH_ATTRIBUTE, new THREE.BufferAttribute(finish, 4));
      geometry.setIndex(indices);
      return geometry;
    },
  };
}
