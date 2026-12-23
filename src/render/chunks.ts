// Cuts a big merged mesh into squares of ground, so the parts out of view are
// skipped instead of the whole canyon or mountain being drawn every frame.
// The squares share the mesh's vertices; each only has its own list of faces.

import * as THREE from 'three';

/** `mesh` cut into squares `cell` units wide, each with bounds of its own. */
export function chunked(mesh: THREE.Mesh, cell: number): THREE.Group {
  const { geometry } = mesh;
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const index = geometry.index;
  const corners = index ? index.count : position.count;
  const vertex = (i: number) => (index ? index.getX(i) : i);
  const faces = new Map<string, number[]>();
  for (let i = 0; i < corners; i += 3) {
    const [a, b, c] = [vertex(i), vertex(i + 1), vertex(i + 2)];
    const x = (position.getX(a) + position.getX(b) + position.getX(c)) / 3;
    const z = (position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3;
    const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    const list = faces.get(key);
    if (list) list.push(a, b, c);
    else faces.set(key, [a, b, c]);
  }
  const group = new THREE.Group();
  const point = new THREE.Vector3();
  for (const list of faces.values()) {
    const part = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      part.setAttribute(name, attribute);
    }
    part.setIndex(list);
    const bounds = new THREE.Box3();
    for (const v of list) bounds.expandByPoint(point.fromBufferAttribute(position, v));
    part.boundingBox = bounds;
    part.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    const piece = new THREE.Mesh(part, mesh.material);
    piece.castShadow = mesh.castShadow;
    piece.receiveShadow = mesh.receiveShadow;
    group.add(piece);
  }
  return group;
}
