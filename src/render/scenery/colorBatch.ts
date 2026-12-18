// Gathers many small solid-colored shapes (parapets, doors, bollards, hulls,
// lamp posts) into one mesh with a color per vertex, so a whole town of
// details costs one draw call instead of hundreds.

import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface ColorBatch {
  /** Queues a copy of `geometry` in `color`, placed by `matrix`. */
  add(
    geometry: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
    matrix: THREE.Matrix4,
  ): void;
  /** Queues an axis-aligned box centered at (x, y, z), turned `turn` about y. */
  box(
    width: number,
    height: number,
    depth: number,
    color: THREE.ColorRepresentation,
    x: number,
    y: number,
    z: number,
    turn?: number,
  ): void;
  /** The merged mesh, flat-shaded, casting and receiving shadows; null if nothing was queued. */
  build(): THREE.Mesh | null;
}

export function createColorBatch(): ColorBatch {
  const pieces: THREE.BufferGeometry[] = [];
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const color = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const batch: ColorBatch = {
    add(geometry, tint, placement) {
      // Non-indexed with only position and normal, so every piece merges with every other.
      const piece = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(
        placement,
      );
      for (const name of Object.keys(piece.attributes)) {
        if (name !== 'position' && name !== 'normal') piece.deleteAttribute(name);
      }
      color.set(tint);
      const count = piece.attributes.position.count;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) colors.set([color.r, color.g, color.b], i * 3);
      piece.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      pieces.push(piece);
    },
    box(width, height, depth, tint, x, y, z, turn = 0) {
      matrix.compose(
        position.set(x, y, z),
        rotation.setFromAxisAngle(up, turn),
        scale.set(width, height, depth),
      );
      batch.add(unitBox, tint, matrix);
    },
    build() {
      if (pieces.length === 0) return null;
      const merged = mergeBufferGeometries(pieces);
      for (const piece of pieces) piece.dispose();
      pieces.length = 0;
      if (!merged) return null;
      const mesh = new THREE.Mesh(
        merged,
        new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      );
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    },
  };
  return batch;
}
