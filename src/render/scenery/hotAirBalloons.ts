// Hot-air balloons drifting slowly over the hills: striped envelopes with a
// skirt, ropes and a wicker basket with two people in it.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { shapeMaterial, shapeOf, type ShapePiece } from './shapes';

const GORES = 16;
const PALETTES: readonly (readonly number[])[] = [
  [0xcf3f34, 0xdcd6c6, 0xcf3f34, 0xe0a92c],
  [0x2f66d0, 0xe0c23a, 0x2f66d0, 0xdcd6c6],
  [0x3c8f4c, 0xe6b52e, 0xdf7a2c, 0xdcd6c6],
  [0x7a4fb0, 0xe58bb0, 0xdcd6c6, 0x2f9a98],
];

function balloon(colors: readonly number[]): THREE.BufferGeometry {
  const profile = [
    [0.75, 0],
    [1.6, 1.2],
    [2.9, 3.2],
    [3.6, 5.2],
    [3.5, 6.9],
    [2.7, 8.3],
    [1.4, 9.2],
    [0.02, 9.5],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const pieces: ShapePiece[] = [];
  const step = (Math.PI * 2) / GORES;
  for (let k = 0; k < GORES; k++) {
    pieces.push({
      geometry: new THREE.LatheGeometry(profile, 1, k * step, step),
      color: new THREE.Color(colors[k % colors.length]).multiplyScalar(0.82),
      top: colors[k % colors.length],
      at: [0, 2.2, 0],
    });
  }
  pieces.push(
    {
      geometry: new THREE.CylinderGeometry(0.78, 0.62, 0.55, 12, 1, true),
      color: colors[0],
      at: [0, 1.95, 0],
    },
    {
      geometry: new THREE.BoxGeometry(1.05, 0.75, 1.05),
      color: 0x7d5630,
      top: 0xa97b48,
      at: [0, 0.38, 0],
    },
    { geometry: new THREE.BoxGeometry(1.16, 0.1, 1.16), color: 0x5b3a22, at: [0, 0.78, 0] },
    {
      geometry: new THREE.ConeGeometry(0.18, 0.55, 6),
      color: 0xf0a030,
      top: 0xffe9a0,
      at: [0, 1.75, 0],
    },
  );
  for (const x of [-0.5, 0.5]) {
    for (const z of [-0.5, 0.5]) {
      pieces.push({
        geometry: new THREE.CylinderGeometry(0.02, 0.02, 1.1, 4),
        color: 0x5b4636,
        at: [x, 1.3, z],
      });
    }
  }
  for (const [x, color] of [
    [-0.2, 0xcf3f34],
    [0.24, 0x2f66d0],
  ]) {
    pieces.push(
      { geometry: new THREE.CylinderGeometry(0.15, 0.15, 0.4, 6), color, at: [x, 0.95, 0.1] },
      { geometry: new THREE.SphereGeometry(0.14, 7, 5), color: 0xd9ac78, at: [x, 1.25, 0.1] },
    );
  }
  return shapeOf(pieces);
}

/** Adds `count` balloons between these distances from the middle; returns the step that drifts them. */
export function addHotAirBalloons(
  scene: THREE.Scene,
  count: number,
  [near, far]: readonly [number, number],
  seed: number,
): (time: number) => void {
  const random = createRng(seed);
  const material = shapeMaterial({ fog: false });
  const balloons = Array.from({ length: count }, (_, k) => {
    const mesh = new THREE.Mesh(balloon(PALETTES[k % PALETTES.length]), material);
    mesh.scale.setScalar(1.7 + random() * 0.8);
    scene.add(mesh);
    return {
      mesh,
      angle: ((k + random() * 0.6) / count) * Math.PI * 2,
      distance: near + random() * (far - near),
      height: 22 + random() * 26,
      phase: random() * 6,
    };
  });
  return (time) => {
    for (const { mesh, angle, distance, height, phase } of balloons) {
      const a = angle + time * 0.0035;
      mesh.position.set(
        Math.cos(a) * distance,
        height + Math.sin(time * 0.16 + phase) * 2.2,
        Math.sin(a) * distance,
      );
      mesh.rotation.y = phase + time * 0.03;
    }
  };
}
