// What the graphics modes draw, and joining a model's parts without changing its shape.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mergeParts } from '../src/render/carModels/mergeParts';
import { graphicsProfile } from '../src/render/graphics';

describe('graphics modes', () => {
  it('quality keeps the full look', () => {
    expect(graphicsProfile('quality', 2)).toEqual({
      detail: 'light',
      shadows: 'live',
      antialias: true,
      maxPixelRatio: 2,
      adaptiveResolution: false,
    });
  });

  it('performance skips edge smoothing only on sharp screens', () => {
    expect(graphicsProfile('performance', 3).antialias).toBe(false);
    expect(graphicsProfile('performance', 1).antialias).toBe(true);
    expect(graphicsProfile('performance', 3).maxPixelRatio).toBe(1.5);
  });

  it('applies debug overrides on top', () => {
    const profile = graphicsProfile('performance', 3, { shadows: 'live' });
    expect(profile.shadows).toBe('live');
    expect(profile.maxPixelRatio).toBe(1.5);
  });
});

/** Every triangle under `root` as rounded text: corners in order plus the color, sorted. */
function triangles(root: THREE.Object3D): string[] {
  root.updateWorldMatrix(true, true);
  const found: string[] = [];
  const point = new THREE.Vector3();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const mesh = object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const { position, color } = geometry.attributes;
    const flipped = mesh.matrixWorld.determinant() < 0;
    for (let i = 0; i < position.count; i += 3) {
      const corners = (flipped ? [0, 2, 1] : [0, 1, 2]).map((corner) => {
        point.fromBufferAttribute(position as THREE.BufferAttribute, i + corner);
        point.applyMatrix4(mesh.matrixWorld);
        return point
          .toArray()
          .map((n) => (Math.round(n * 1e4) / 1e4 + 0).toFixed(4))
          .join(',');
      });
      // A cone's tip has triangles with no area, which joining drops.
      if (new Set(corners).size < 3) continue;
      // A joined mesh carries each part's color in its corners.
      const shown = color
        ? new THREE.Color().fromBufferAttribute(color as THREE.BufferAttribute, i)
        : mesh.material.color;
      found.push(`${shown.getHexString()} ${corners.join(' ')}`);
    }
  });
  return found.sort();
}

describe('joining car parts', () => {
  const red = () => new THREE.MeshLambertMaterial({ color: 0xff0000 });
  function model() {
    const root = new THREE.Group();
    const shared = red();
    for (const x of [-1, 0, 1]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(), shared);
      box.position.x = x;
      root.add(box);
    }
    // The same look in another material, turned and mirrored, inside a moved group.
    const group = new THREE.Group();
    group.position.set(0, 2, 0);
    const mirrored = new THREE.Mesh(new THREE.ConeGeometry(1, 2, 5), red());
    mirrored.rotation.z = 0.4;
    mirrored.scale.x = -1;
    group.add(mirrored);
    root.add(group);
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ color: 1 })));
    const wheel = new THREE.Group();
    wheel.position.set(3, 0, 0);
    wheel.add(new THREE.Mesh(new THREE.BoxGeometry(), shared));
    wheel.add(new THREE.Mesh(new THREE.SphereGeometry(1, 4, 3), shared));
    root.add(wheel);
    return { root, wheels: [{ mesh: wheel, radius: 1 }], centerZ: 0 };
  }

  it('keeps every triangle you can see, its facing and its color, in fewer meshes', () => {
    const before = triangles(model().root);
    const joined = model();
    mergeParts(joined);
    expect(triangles(joined.root)).toEqual(before);
    const meshes: THREE.Object3D[] = [];
    joined.root.traverse((object) => {
      if (object instanceof THREE.Mesh) meshes.push(object);
    });
    // The body and the wheel.
    expect(meshes).toHaveLength(2);
  });

  it('keeps wheels separate, so they still spin', () => {
    const joined = model();
    mergeParts(joined);
    expect(joined.wheels[0].mesh.parent).toBe(joined.root);
    expect(joined.wheels[0].mesh.children).toHaveLength(1);
  });
});
