// Joins a finished car model's many small parts into one mesh for the body and
// one for each wheel (they spin), so a car costs 7 draw calls instead of about
// 150. Colors move from the materials into the mesh; see carSkin.ts. Only the
// number roundel, which has a picture on it, and the dark inside of the body
// stay on their own. The car looks the same as before.

import * as THREE from 'three';
import { CarSkinMaterial, lookOf } from './carSkin';
import type { CarModel } from './parts';
import { createSkinBuilder } from './skinBuilder';

/** Joins the plain parts under `root` into one mesh, except the `apart` groups and what is in them. */
export function joinUnder(
  root: THREE.Object3D,
  skin: THREE.Material,
  apart: ReadonlySet<THREE.Object3D>,
): void {
  root.updateWorldMatrix(true, true);
  const fromWorld = root.matrixWorld.clone().invert();
  const parts: THREE.Mesh[] = [];
  const builder = createSkinBuilder();
  const collect = (object: THREE.Object3D): void => {
    if (apart.has(object)) return;
    if (object instanceof THREE.Mesh && object.visible && !Array.isArray(object.material)) {
      const look = lookOf(object.material as THREE.Material);
      if (look) {
        parts.push(object);
        builder.add(object.geometry, fromWorld.clone().multiply(object.matrixWorld), look);
      }
    }
    for (const child of object.children) collect(child);
  };
  collect(root);

  const joined = builder.build();
  if (!joined) return;
  const mesh = new THREE.Mesh(joined, skin);
  mesh.castShadow = parts.some((part) => part.castShadow);
  for (const part of parts) {
    // What hangs from a joined part and is drawn on its own moves up in its place.
    for (const child of [...part.children]) root.attach(child);
    part.removeFromParent();
    part.geometry.dispose();
    (part.material as THREE.Material).dispose();
  }
  root.add(mesh);
}

export function mergeParts(model: CarModel): void {
  const skin = new CarSkinMaterial();
  const wheels = new Set<THREE.Object3D>(model.wheels.map((wheel) => wheel.mesh));
  joinUnder(model.root, skin, wheels);
  for (const wheel of wheels) joinUnder(wheel, skin, new Set());
}
