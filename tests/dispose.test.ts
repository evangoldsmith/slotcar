// Dropping a scene must free everything it put on the graphics card, or memory grows with every race.

import * as THREE from 'three';
import { expect, it } from 'vitest';
import { disposeObject } from '../src/render/dispose';

it('frees instanced copies and shadow maps along with shapes and materials', () => {
  const freed: string[] = [];
  const scene = new THREE.Scene();
  const copies = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  copies.addEventListener('dispose', () => freed.push('copies'));
  copies.geometry.addEventListener('dispose', () => freed.push('shape'));
  const sun = new THREE.DirectionalLight();
  sun.shadow.map = new THREE.WebGLRenderTarget(4, 4);
  sun.shadow.map.addEventListener('dispose', () => freed.push('shadow map'));
  scene.add(copies, sun);
  disposeObject(scene);
  expect(freed.sort()).toEqual(['copies', 'shadow map', 'shape']);
});
