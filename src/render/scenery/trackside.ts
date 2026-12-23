// Flags on poles beside a JSON track, flapping in the breeze.

import * as THREE from 'three';
import type { Rng } from '../../sim/rng';
import { flatMaterial } from '../materials';

const FLAG_POLE_HEIGHT = 4.2;
const FLAG_POLE_COLOR = 0xe8e8e8;
const FLAG_WIDTH = 1.4;
const FLAG_HEIGHT = 0.9;
const FLAG_COLORS = [0xff5a4e, 0x3a7bff, 0xffd23f, 0x2ec4b6, 0xffffff];
/** Flap: swing angle, radians, and rate, swings per second. */
const FLAP_ANGLE = 0.45;
const FLAP_RATE = 0.7;

export interface TracksideObject {
  object: THREE.Object3D;
  /** Animation step for props that move, given seconds since the scene was built. */
  update?: (time: number) => void;
}

export function flag(random: Rng): TracksideObject {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.07, FLAG_POLE_HEIGHT, 6),
    flatMaterial(FLAG_POLE_COLOR),
  );
  pole.position.y = FLAG_POLE_HEIGHT / 2;
  // The cloth hangs from a hinge at the pole so it swings like a flag.
  const hinge = new THREE.Group();
  hinge.position.y = FLAG_POLE_HEIGHT - FLAG_HEIGHT / 2;
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(FLAG_WIDTH, FLAG_HEIGHT),
    flatMaterial(FLAG_COLORS[Math.floor(random() * FLAG_COLORS.length)], {
      side: THREE.DoubleSide,
    }),
  );
  cloth.position.x = FLAG_WIDTH / 2;
  cloth.castShadow = true;
  hinge.add(cloth);
  group.add(pole, hinge);
  const phase = random() * Math.PI * 2;
  return {
    object: group,
    update(time) {
      const swing = Math.sin(time * FLAP_RATE * Math.PI * 2 + phase);
      hinge.rotation.y = swing * FLAP_ANGLE + Math.sin(time * 3.1 + phase) * 0.08;
    },
  };
}
