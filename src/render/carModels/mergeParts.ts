// Joins a finished car model's many small parts into one mesh per look, so a
// car costs a handful of draw calls instead of about 150. Parts that look
// alike (same kind of material with the same values) become one mesh; each
// wheel is joined on its own, since it spins. The car looks exactly the same.

import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CarModel } from './parts';

/** Material fields that say which copy it is, not how it looks. */
const IDENTITY_FIELDS = new Set(['uuid', 'id', 'name', 'version']);

/** A key two materials share only if they draw the same. A textured material only matches itself. */
function lookKey(material: THREE.Material): string {
  const look: string[] = [material.type];
  for (const [field, value] of Object.entries(material) as [string, unknown][]) {
    if (value instanceof THREE.Texture) return material.uuid;
    if (IDENTITY_FIELDS.has(field)) continue;
    if (value instanceof THREE.Color) look.push(`${field}:${value.getHexString()}`);
    else if (typeof value !== 'object' && typeof value !== 'function') {
      look.push(`${field}:${String(value)}`);
    }
  }
  return look.join('|');
}

/** Turns every triangle over, for a part mirrored by a negative scale. */
function flipTriangles(geometry: THREE.BufferGeometry): void {
  for (const attribute of Object.values(geometry.attributes)) {
    const { array, itemSize } = attribute as THREE.BufferAttribute;
    const values = array as Float32Array;
    for (let corner = 0; corner < values.length; corner += itemSize * 3) {
      for (let i = 0; i < itemSize; i++) {
        const second = corner + itemSize + i;
        const third = corner + itemSize * 2 + i;
        [values[second], values[third]] = [values[third], values[second]];
      }
    }
  }
}

/** The mesh's geometry as `root` sees it, with only what its material reads. */
function placedGeometry(mesh: THREE.Mesh, toRoot: THREE.Matrix4): THREE.BufferGeometry {
  const source = mesh.geometry;
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  const material = mesh.material as THREE.Material & { map?: THREE.Texture | null };
  for (const name of Object.keys(geometry.attributes)) {
    const needed = name === 'position' || name === 'normal' || (name === 'uv' && material.map);
    if (!needed) geometry.deleteAttribute(name);
  }
  geometry.applyMatrix4(toRoot);
  if (toRoot.determinant() < 0) flipTriangles(geometry);
  return geometry;
}

/** Meshes with a single material and no special drawing order can be joined. */
const canJoin = (object: THREE.Object3D): object is THREE.Mesh =>
  object instanceof THREE.Mesh &&
  !(object instanceof THREE.InstancedMesh) &&
  !Array.isArray(object.material) &&
  object.renderOrder === 0 &&
  object.visible;

/** Joins everything under `root` except the `apart` groups and what is in them. */
function joinUnder(root: THREE.Object3D, apart: ReadonlySet<THREE.Object3D>): void {
  root.updateWorldMatrix(true, true);
  const fromWorld = root.matrixWorld.clone().invert();
  const looks = new Map<string, THREE.Mesh[]>();
  const collect = (object: THREE.Object3D): void => {
    if (apart.has(object)) return;
    if (object !== root && canJoin(object)) {
      const key = `${lookKey(object.material as THREE.Material)}|${object.castShadow}|${object.receiveShadow}`;
      const alike = looks.get(key);
      if (alike) alike.push(object);
      else looks.set(key, [object]);
    }
    for (const child of object.children) collect(child);
  };
  collect(root);

  for (const alike of looks.values()) {
    if (alike.length < 2) continue;
    // A mesh with children has to stay where they hang from it.
    const parts = alike.filter((mesh) => mesh.children.length === 0);
    const pieces = parts.map((mesh) =>
      placedGeometry(mesh, fromWorld.clone().multiply(mesh.matrixWorld)),
    );
    const merged = pieces.length > 1 ? mergeBufferGeometries(pieces) : null;
    for (const piece of pieces) piece.dispose();
    if (!merged) continue;
    const joined = new THREE.Mesh(merged, parts[0].material);
    joined.castShadow = parts[0].castShadow;
    joined.receiveShadow = parts[0].receiveShadow;
    for (const mesh of parts) {
      mesh.geometry.dispose();
      mesh.removeFromParent();
    }
    root.add(joined);
  }
}

export function mergeParts(model: CarModel): void {
  const wheels = new Set<THREE.Object3D>(model.wheels.map((wheel) => wheel.mesh));
  joinUnder(model.root, wheels);
  for (const wheel of wheels) joinUnder(wheel, new Set());
}
