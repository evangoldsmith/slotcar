// Joining car parts into one mesh: shared corners are stored once, each part
// keeps its look, and mirrored and two-sided parts face the right way.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createSkinBuilder, type PartLook } from '../src/render/carModels/skinBuilder';

const PAINT: PartLook = {
  color: new THREE.Color(1, 0, 0),
  shininess: 80,
  glow: 0,
  flat: true,
  twoSided: false,
};
const STILL = new THREE.Matrix4();

function built(add: (builder: ReturnType<typeof createSkinBuilder>) => void): THREE.BufferGeometry {
  const builder = createSkinBuilder();
  add(builder);
  const geometry = builder.build();
  if (!geometry) throw new Error('nothing was built');
  return geometry;
}

const numbers = (geometry: THREE.BufferGeometry, name: string) =>
  Array.from((geometry.getAttribute(name) as THREE.BufferAttribute).array);
const corners = (geometry: THREE.BufferGeometry) => Array.from(geometry.index?.array ?? []);

/** The way a triangle faces by its corner order. */
function facing(geometry: THREE.BufferGeometry, triangle: number): THREE.Vector3 {
  const [a, b, c] = [0, 1, 2].map((i) =>
    new THREE.Vector3().fromBufferAttribute(
      geometry.getAttribute('position') as THREE.BufferAttribute,
      corners(geometry)[triangle * 3 + i],
    ),
  );
  return b.sub(a).cross(c.sub(a)).normalize();
}

describe('skin builder', () => {
  it('stores each corner of a box once per face', () => {
    const geometry = built((b) => b.add(new THREE.BoxGeometry().toNonIndexed(), STILL, PAINT));
    expect(corners(geometry)).toHaveLength(36);
    expect(geometry.getAttribute('position').count).toBe(24);
  });

  it('keeps the color and finish of each part', () => {
    const lamp = { ...PAINT, color: new THREE.Color(0, 1, 0), shininess: 0, glow: 1 };
    const geometry = built((b) => {
      b.add(new THREE.PlaneGeometry(), STILL, PAINT);
      b.add(new THREE.PlaneGeometry(), STILL, lamp);
    });
    // Four corners of four numbers each per plane.
    expect(numbers(geometry, 'color').slice(12, 20)).toEqual([255, 0, 0, 255, 0, 255, 0, 255]);
    expect(numbers(geometry, 'finish').slice(12, 20)).toEqual([80, 0, 0, 0, 0, 1, 0, 0]);
  });

  it('keeps a mirrored part facing outward', () => {
    const mirror = new THREE.Matrix4().makeScale(-1, 1, 1);
    const geometry = built((b) => b.add(new THREE.PlaneGeometry(), mirror, PAINT));
    expect(facing(geometry, 0).z).toBeCloseTo(1);
  });

  it('draws both sides of a two-sided part', () => {
    const geometry = built((b) =>
      b.add(new THREE.PlaneGeometry(), STILL, { ...PAINT, twoSided: true }),
    );
    expect(corners(geometry)).toHaveLength(12);
    const ways = [0, 1, 2, 3].map((i) => Math.round(facing(geometry, i).z)).sort();
    expect(ways).toEqual([-1, -1, 1, 1]);
  });

  it('drops triangles with no area', () => {
    const flat = new THREE.Matrix4().makeScale(0, 1, 1);
    const builder = createSkinBuilder();
    builder.add(new THREE.PlaneGeometry(), flat, PAINT);
    expect(builder.build()).toBeNull();
  });
});
