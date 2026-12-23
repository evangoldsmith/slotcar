// The soft dark spot under a car that stands in for its shadow when shadows
// aren't redrawn every frame. It lies on the road under a car in its slot,
// and on the ground under one that is tumbling, fading as the car flies up.

import * as THREE from 'three';
import type { CarState } from '../sim/car';
import { RESPAWN_DROP_HEIGHT } from '../sim/tuning';

/** The spot's size, and how far behind the car's origin (its front pin) its middle is, units. */
const SPOT_WIDTH = 2.1;
const SPOT_LENGTH = 3.7;
const SPOT_BACK = 1.05;
/** Darkness in the middle, 0 to 1. */
const SPOT_OPACITY = 0.5;
/** Height above the wheels' lowest point, clear of the road's painted layers, units. */
const SPOT_LIFT = 0.02;
/** Drawn over the road's layers at the same height (they use offsets up to 5, see trackMesh.ts). */
const SPOT_LAYER = 8;
/** A car this high above the ground has no spot, units. */
const FADE_HEIGHT = 5;
const TEXTURE_SIZE = 64;

export interface GroundSpot {
  update(car: CarState): void;
  dispose(): void;
}

/** Black in the middle fading to clear at the edge. */
function spotTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext('2d');
  if (context) {
    const middle = TEXTURE_SIZE / 2;
    const fade = context.createRadialGradient(middle, middle, 0, middle, middle, middle);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(0.45, 'rgba(0,0,0,0.85)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = fade;
    context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  }
  return new THREE.CanvasTexture(canvas);
}

/** `groundHeight` gives the ground's height where a tumbling car is; `size` is 1 for a full-size car. */
export function createGroundSpot(
  scene: THREE.Scene,
  groundHeight: (x: number, z: number) => number,
  size = 1,
): GroundSpot {
  const texture = spotTexture();
  const geometry = new THREE.PlaneGeometry(SPOT_WIDTH, SPOT_LENGTH)
    .rotateX(-Math.PI / 2)
    .translate(0, 0, -SPOT_BACK);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    opacity: SPOT_OPACITY,
    polygonOffset: true,
    polygonOffsetFactor: -SPOT_LAYER,
    polygonOffsetUnits: -SPOT_LAYER * 2,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.order = 'YXZ';
  mesh.scale.setScalar(size);
  scene.add(mesh);
  return {
    update(car) {
      const { x, y, z } = car.position;
      const slotted = car.mode === 'slotted';
      // In its slot the car is as low as it goes, except while it drops in after a respawn.
      const above = slotted
        ? car.dropIn * car.dropIn * RESPAWN_DROP_HEIGHT
        : Math.max(0, y - groundHeight(x, z));
      mesh.position.set(x, y - above + SPOT_LIFT, z);
      mesh.rotation.set(slotted ? car.rotation.x : 0, car.rotation.y, 0);
      material.opacity = SPOT_OPACITY * Math.max(0, 1 - above / FADE_HEIGHT);
    },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
