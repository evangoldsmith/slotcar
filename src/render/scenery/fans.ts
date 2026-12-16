// Spectators: a box body and a head each, all drawn as two instanced meshes
// so hundreds cost two draw calls. Some cheer (hop on the spot) and some
// stand still; update() moves them.

import * as THREE from 'three';
import type { Rng } from '../../sim/rng';
import { flatMaterial } from '../materials';

const BODY_WIDTH = 0.5;
const BODY_HEIGHT = 0.7;
const BODY_DEPTH = 0.38;
const HEAD_SIZE = 0.32;
/** Gap between the top of the body and the head, units. */
const NECK = 0.04;
const SHIRT_COLORS = [0xff5a4e, 0x3a7bff, 0xffd23f, 0xffffff, 0x9b6bff, 0x2ec4b6, 0xff8fb1];
const SKIN_COLORS = [0xf2c9a0, 0xd9a273, 0x9c6b45, 0x6b4428];
/** Share of fans that cheer. */
const CHEER_SHARE = 0.45;
/** Hop height and rate of a cheering fan, units and hops per second. */
const HOP_HEIGHT = 0.18;
const HOP_RATE_MIN = 1.4;
const HOP_RATE_SPAN = 1.2;

/** Where one fan stands: feet position and the turn that faces the track. */
export interface FanSpot {
  x: number;
  y: number;
  z: number;
  facing: number;
}

export interface Fans {
  readonly object: THREE.Object3D;
  update(time: number): void;
}

export function createFans(spots: readonly FanSpot[], random: Rng): Fans {
  const bodies = new THREE.InstancedMesh(
    new THREE.BoxGeometry(BODY_WIDTH, BODY_HEIGHT, BODY_DEPTH),
    flatMaterial(0xffffff),
    spots.length,
  );
  const heads = new THREE.InstancedMesh(
    new THREE.BoxGeometry(HEAD_SIZE, HEAD_SIZE, HEAD_SIZE),
    flatMaterial(0xffffff),
    spots.length,
  );
  bodies.castShadow = true;
  // Instances spread far from the mesh's origin, so its bounds say nothing.
  bodies.frustumCulled = heads.frustumCulled = false;
  const color = new THREE.Color();
  const hops = spots.map(() => {
    const cheering = random() < CHEER_SHARE;
    return {
      height: cheering ? HOP_HEIGHT * (0.6 + random() * 0.8) : 0,
      rate: HOP_RATE_MIN + random() * HOP_RATE_SPAN,
      phase: random() * Math.PI * 2,
    };
  });
  spots.forEach((_, i) => {
    bodies.setColorAt(i, color.setHex(SHIRT_COLORS[Math.floor(random() * SHIRT_COLORS.length)]));
    heads.setColorAt(i, color.setHex(SKIN_COLORS[Math.floor(random() * SKIN_COLORS.length)]));
  });

  const matrix = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  function place(time: number): void {
    spots.forEach((spot, i) => {
      const hop = hops[i];
      const lift = hop.height * Math.max(0, Math.sin(time * hop.rate * Math.PI * 2 + hop.phase));
      turn.makeRotationY(spot.facing);
      matrix.makeTranslation(spot.x, spot.y + lift + BODY_HEIGHT / 2, spot.z).multiply(turn);
      bodies.setMatrixAt(i, matrix);
      matrix
        .makeTranslation(spot.x, spot.y + lift + BODY_HEIGHT + NECK + HEAD_SIZE / 2, spot.z)
        .multiply(turn);
      heads.setMatrixAt(i, matrix);
    });
    bodies.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
  }
  place(0);

  const object = new THREE.Group();
  object.add(bodies, heads);
  return { object, update: place };
}
