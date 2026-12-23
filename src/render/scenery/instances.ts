// Draws many copies of one shape, each with its own place and tint. The
// copies are split into squares of ground, and each square is skipped when
// it is out of view, so a forest or a crowd only costs what the camera sees.
// (three.js r149 would otherwise test the shape's own bounds at the origin.)

import * as THREE from 'three';

/** Side of one square unless a caller asks for another, units. */
const CELL = 64;

export interface Copy {
  matrix: THREE.Matrix4;
  /** Multiplies the shape's own colors. White when left out. */
  tint?: THREE.Color;
  /** Extra numbers for the material's shader, one per name in `extras`. */
  extra?: readonly number[];
}

export interface CopyOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Side of the squares the copies are split into, units. */
  cell?: number;
  /** Shader attributes: name and how many numbers each takes from `extra`. */
  extras?: readonly { name: string; size: number }[];
  /** Casts a shadow but isn't drawn itself. */
  shadowOnly?: boolean;
  /** Squares nearer or farther than this from the camera are skipped, units. Not for shapes that cast shadows. */
  from?: number;
  reach?: number;
  /** Added to each square's bounds, for shapes their shader moves, units. */
  sway?: number;
}

/** Draws nothing in the picture: for shapes that are only there to cast a shadow. */
const hidden = () =>
  new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });

/**
 * Draws the copies only while the camera is between these distances from the
 * edge of their square. Measured from the square itself, never from what
 * stands in it, so a near and a far version of one crowd always swap at the
 * same moment and there is never a gap where neither is drawn.
 */
function drawWithin(
  mesh: THREE.InstancedMesh,
  key: string,
  side: number,
  from: number,
  reach: number,
): void {
  const all = mesh.count;
  const [column, row] = key.split(',').map(Number);
  const middle = new THREE.Vector3((column + 0.5) * side, 0, (row + 0.5) * side);
  const eye = new THREE.Vector3();
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    const distance =
      eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(middle) - side * Math.SQRT1_2;
    mesh.count = distance < reach && distance >= from ? all : 0;
  };
}

/** Adds one instanced mesh per occupied square to `parent`. */
export function addCopies(
  parent: THREE.Object3D,
  shape: THREE.BufferGeometry,
  material: THREE.Material,
  copies: readonly Copy[],
  options: CopyOptions = {},
): void {
  if (copies.length === 0) return;
  const drawn = options.shadowOnly ? hidden() : material;
  shape.computeBoundingSphere();
  const own = shape.boundingSphere ?? new THREE.Sphere();
  const side = options.cell ?? CELL;
  const cells = new Map<string, Copy[]>();
  for (const copy of copies) {
    const e = copy.matrix.elements;
    const key = `${Math.floor(e[12] / side)},${Math.floor(e[14] / side)}`;
    const cell = cells.get(key);
    if (cell) cell.push(copy);
    else cells.set(key, [copy]);
  }
  // Every copy gets a tint, white if it has none: meshes that share a material must agree on this.
  const tinted = !options.shadowOnly;
  const white = new THREE.Color(1, 1, 1);
  for (const [key, cell] of cells) {
    // Each square shares the shape's vertices but has bounds of its own.
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(shape.index);
    for (const [name, attribute] of Object.entries(shape.attributes)) {
      geometry.setAttribute(name, attribute);
    }
    const bounds = new THREE.Box3();
    const sphere = new THREE.Sphere();
    const mesh = new THREE.InstancedMesh(geometry, drawn, cell.length);
    cell.forEach((copy, i) => {
      mesh.setMatrixAt(i, copy.matrix);
      if (tinted) mesh.setColorAt(i, copy.tint ?? white);
      sphere.copy(own).applyMatrix4(copy.matrix);
      bounds.union(
        new THREE.Box3(
          sphere.center.clone().subScalar(sphere.radius),
          sphere.center.clone().addScalar(sphere.radius),
        ),
      );
    });
    let offset = 0;
    for (const { name, size } of options.extras ?? []) {
      const values = new Float32Array(cell.length * size);
      cell.forEach((copy, i) => {
        for (let k = 0; k < size; k++) values[i * size + k] = copy.extra?.[offset + k] ?? 0;
      });
      geometry.setAttribute(name, new THREE.InstancedBufferAttribute(values, size));
      offset += size;
    }
    geometry.boundingBox = bounds;
    geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    geometry.boundingSphere.radius += options.sway ?? 0;
    mesh.castShadow = options.castShadow ?? options.shadowOnly ?? false;
    mesh.receiveShadow = options.receiveShadow ?? false;
    if (options.reach !== undefined || options.from !== undefined) {
      drawWithin(mesh, key, side, options.from ?? -Infinity, options.reach ?? Infinity);
    }
    parent.add(mesh);
  }
}

const position = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const scaling = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

/** A matrix for a copy standing at (x, y, z), turned about the vertical and scaled. */
export function standing(
  x: number,
  y: number,
  z: number,
  turn = 0,
  scale: number | readonly [number, number, number] = 1,
): THREE.Matrix4 {
  if (typeof scale === 'number') scaling.setScalar(scale);
  else scaling.set(...scale);
  return new THREE.Matrix4().compose(
    position.set(x, y, z),
    rotation.setFromAxisAngle(up, turn),
    scaling,
  );
}
