// Builds one vertex-colored shape out of many small solids, for scenery that
// is drawn as instanced copies: trees, people, bushes. Colors can fade from
// a shape's foot to its top.

import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rockNoise } from '../desert/rock';

export interface ShapePiece {
  geometry: THREE.BufferGeometry;
  color: THREE.ColorRepresentation;
  /** The color at the top of the piece; `color` is then at its foot. */
  top?: THREE.ColorRepresentation;
  at?: readonly [x: number, y: number, z: number];
  turn?: readonly [x: number, y: number, z: number];
  scale?: number | readonly [x: number, y: number, z: number];
  /** Pushes the corners about by up to this much, so it looks grown rather than made, units. */
  rough?: number;
  /** Values of an extra attribute `part`, for the material's shader. */
  part?: number;
}

/** Joins the pieces into one flat-faced geometry with position, normal, color and part. */
export function shapeOf(pieces: readonly ShapePiece[]): THREE.BufferGeometry {
  const done = pieces.map((piece) => {
    const geometry = piece.geometry.index ? piece.geometry.toNonIndexed() : piece.geometry.clone();
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position') geometry.deleteAttribute(name);
    }
    const scale = piece.scale ?? 1;
    geometry.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...(piece.at ?? [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(piece.turn ?? [0, 0, 0]))),
        typeof scale === 'number'
          ? new THREE.Vector3(scale, scale, scale)
          : new THREE.Vector3(...scale),
      ),
    );
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    if (piece.rough) {
      const p = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        position.setXYZ(
          i,
          p.x + rockNoise(p.x * 3, p.y * 3, p.z * 3, 1) * piece.rough,
          p.y + rockNoise(p.x * 3 + 31, p.y * 3, p.z * 3, 1) * piece.rough,
          p.z + rockNoise(p.x * 3, p.y * 3 + 57, p.z * 3, 1) * piece.rough,
        );
      }
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    const box = geometry.boundingBox ?? new THREE.Box3();
    const foot = new THREE.Color(piece.color);
    const top = new THREE.Color(piece.top ?? piece.color);
    const color = new THREE.Color();
    const colors = new Float32Array(position.count * 3);
    const height = Math.max(1e-6, box.max.y - box.min.y);
    for (let i = 0; i < position.count; i++) {
      color.copy(foot).lerp(top, (position.getY(i) - box.min.y) / height);
      colors.set([color.r, color.g, color.b], i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute(
      'part',
      new THREE.BufferAttribute(new Float32Array(position.count).fill(piece.part ?? 0), 1),
    );
    return geometry;
  });
  const merged = mergeBufferGeometries(done);
  for (const geometry of done) geometry.dispose();
  if (!merged) throw new Error('A shape needs at least one piece');
  return merged;
}

/**
 * The material for grass blades and leaves: seen from both sides, and lit
 * the same on each, so half of them don't turn black.
 */
export function bladeMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
    );
  };
  material.customProgramCacheKey = () => 'blades';
  return material;
}

/** The material for shapes: flat-faced, in the shape's own colors. */
export function shapeMaterial(
  options: THREE.MeshLambertMaterialParameters = {},
): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...options });
}
