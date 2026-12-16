// Small trackside props for a JSON track: stacked tyres, flags that flap in
// the breeze, marshal posts and parked cars. Flags return an animation step.

import * as THREE from 'three';
import type { Rng } from '../../sim/rng';
import { flatMaterial } from '../materials';

const TIRE_RADIUS = 0.42;
const TIRE_HEIGHT = 0.28;
const TIRES_PER_STACK = 3;
const TIRE_COLOR = 0x26282e;
/** Every few stacks the top tyre is painted, colors. */
const TIRE_PAINT = [0xffffff, 0xff5a4e];

const FLAG_POLE_HEIGHT = 4.2;
const FLAG_POLE_COLOR = 0xe8e8e8;
const FLAG_WIDTH = 1.4;
const FLAG_HEIGHT = 0.9;
const FLAG_COLORS = [0xff5a4e, 0x3a7bff, 0xffd23f, 0x2ec4b6, 0xffffff];
/** Flap: swing angle, radians, and rate, swings per second. */
const FLAP_ANGLE = 0.45;
const FLAP_RATE = 0.7;

const MARSHAL_COLOR = 0xff8c1a;
const MARSHAL_ROOF_COLOR = 0xffffff;

const CAR_COLORS = [0xff5a4e, 0x3a7bff, 0xffd23f, 0xffffff, 0x2b2f3a, 0x8fd16a, 0xc0c4cc];
const CAR_GLASS_COLOR = 0x4b6a7a;
const WHEEL_COLOR = 0x1d1f24;

export interface TracksideObject {
  object: THREE.Object3D;
  /** Animation step for props that move, given seconds since the scene was built. */
  update?: (time: number) => void;
}

function block(width: number, height: number, depth: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), flatMaterial(color));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** `index` counts stacks along the track so every third gets a painted top. */
export function tireStack(index: number): TracksideObject {
  const stack = new THREE.Group();
  const painted = index % 3 === 0;
  for (let i = 0; i < TIRES_PER_STACK; i++) {
    const top = i === TIRES_PER_STACK - 1;
    const color = painted && top ? TIRE_PAINT[Math.floor(index / 3) % 2] : TIRE_COLOR;
    const tyre = new THREE.Mesh(
      new THREE.CylinderGeometry(TIRE_RADIUS, TIRE_RADIUS, TIRE_HEIGHT, 10),
      flatMaterial(color),
    );
    tyre.position.y = TIRE_HEIGHT / 2 + i * TIRE_HEIGHT;
    stack.add(tyre);
  }
  return { object: stack };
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

export function marshalPost(): TracksideObject {
  const post = new THREE.Group();
  const hut = block(1.2, 1.5, 1.2, MARSHAL_COLOR);
  hut.position.y = 0.75;
  const roof = block(1.5, 0.15, 1.5, MARSHAL_ROOF_COLOR);
  roof.position.y = 1.58;
  const window = block(0.8, 0.35, 0.05, 0x3b3f4a);
  window.position.set(0, 1.1, -0.61);
  post.add(hut, roof, window);
  return { object: post };
}

export function parkedCar(random: Rng): TracksideObject {
  const car = new THREE.Group();
  const color = CAR_COLORS[Math.floor(random() * CAR_COLORS.length)];
  // Nose to the row's front: the car's length runs across the row (local z).
  const body = block(1.3, 0.55, 2.4, color);
  body.position.y = 0.5;
  const cabin = block(1.1, 0.45, 1.2, color);
  cabin.position.set(0, 0.98, 0.15);
  const glass = block(1.12, 0.3, 1.0, CAR_GLASS_COLOR);
  glass.position.set(0, 1.0, 0.15);
  car.add(body, cabin, glass);
  for (const x of [-0.62, 0.62]) {
    for (const z of [-0.75, 0.75]) {
      const wheel = block(0.15, 0.45, 0.45, WHEEL_COLOR);
      wheel.position.set(x, 0.23, z);
      car.add(wheel);
    }
  }
  return { object: car };
}
