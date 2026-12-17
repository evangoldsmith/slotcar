// Collects many copies of the same shape (trees, rocks) and draws each
// shape-and-color pair as one instanced mesh, so a forest of a thousand trees
// costs a handful of draw calls instead of thousands.

import * as THREE from 'three';

export interface Batches {
  /** Queues one copy of `geometry` in `material`, placed by `matrix` (copied). */
  add(geometry: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4): void;
  /** Adds one instanced mesh per queued pair to `scene`. */
  addTo(scene: THREE.Scene): void;
}

export function createBatches(): Batches {
  const queued = new Map<THREE.BufferGeometry, Map<THREE.Material, THREE.Matrix4[]>>();
  return {
    add(geometry, material, matrix) {
      let byMaterial = queued.get(geometry);
      if (!byMaterial) {
        byMaterial = new Map();
        queued.set(geometry, byMaterial);
      }
      let matrices = byMaterial.get(material);
      if (!matrices) {
        matrices = [];
        byMaterial.set(material, matrices);
      }
      matrices.push(matrix.clone());
    },
    addTo(scene) {
      for (const [geometry, byMaterial] of queued) {
        for (const [material, matrices] of byMaterial) {
          const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
          matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
          mesh.instanceMatrix.needsUpdate = true;
          mesh.castShadow = true;
          // three.js r149 culls an instanced mesh by the shape's own bounds
          // at the origin, which would hide copies placed far from it.
          mesh.frustumCulled = false;
          scene.add(mesh);
        }
      }
    },
  };
}
