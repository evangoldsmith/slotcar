// Shared material helper: the flat-shaded Lambert look used for almost every
// object in the scene.

import * as THREE from 'three';

export function flatMaterial(
  color: THREE.ColorRepresentation,
  options: THREE.MeshLambertMaterialParameters = {},
): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...options });
}
