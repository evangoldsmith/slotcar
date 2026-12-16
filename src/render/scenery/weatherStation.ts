// The weather station at the top of Summit Hill Climb: a white hut with a red
// roof on a concrete base, a red-and-white mast with a radar ball, and on the
// roof a spinning cup anemometer, a wind sock and a solar panel.

import * as THREE from 'three';
import { flatMaterial } from '../materials';
import type { TracksideObject } from './trackside';

const HUT_WIDTH = 3.2;
const HUT_HEIGHT = 2.2;
const HUT_DEPTH = 2.6;
const HUT_COLOR = 0xffffff;
const ROOF_COLOR = 0xff5a4e;
const ROOF_THICKNESS = 0.3;
const ROOF_OVERHANG = 0.2;
/** The concrete base reaches this far below the ground so slopes never show under it, units. */
const BASE_DEPTH = 1.4;
const BASE_COLOR = 0xb9b4a8;
const DOOR_COLOR = 0x3b3f4a;
const WINDOW_COLOR = 0x6cc3e0;
const MAST_HEIGHT = 5;
const MAST_OFFSET = 2.6;
const MAST_COLOR = 0xff5a4e;
const MAST_STRIPE_COLOR = 0xffffff;
const BALL_RADIUS = 0.4;
const STEEL_COLOR = 0xd5d8de;
const SOCK_COLOR = 0xff8a3d;
const PANEL_COLOR = 0x2b3f6b;
/** Anemometer turns per second and the wind sock's sway, radians and rate. */
const ROTOR_SPEED = 5;
const SOCK_SWAY = 0.35;
const SOCK_RATE = 0.45;

function block(width: number, height: number, depth: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), flatMaterial(color));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A small pole, its foot at `y`. */
function pole(height: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.05, height, 6),
    flatMaterial(STEEL_COLOR),
  );
  mesh.position.set(x, y + height / 2, z);
  mesh.castShadow = true;
  return mesh;
}

export function weatherStation(): Required<TracksideObject> {
  const group = new THREE.Group();

  const base = block(HUT_WIDTH + 0.3, BASE_DEPTH, HUT_DEPTH + 0.3, BASE_COLOR);
  base.position.y = -BASE_DEPTH / 2 + 0.1;
  const hut = block(HUT_WIDTH, HUT_HEIGHT, HUT_DEPTH, HUT_COLOR);
  hut.position.y = HUT_HEIGHT / 2;
  const roof = block(
    HUT_WIDTH + ROOF_OVERHANG * 2,
    ROOF_THICKNESS,
    HUT_DEPTH + ROOF_OVERHANG * 2,
    ROOF_COLOR,
  );
  const roofTop = HUT_HEIGHT + ROOF_THICKNESS;
  roof.position.y = HUT_HEIGHT + ROOF_THICKNESS / 2;
  const door = block(0.8, 1.5, 0.05, DOOR_COLOR);
  door.position.set(-0.7, 0.75, HUT_DEPTH / 2 + 0.02);
  const window = block(0.9, 0.6, 0.05, WINDOW_COLOR);
  window.position.set(0.7, 1.3, HUT_DEPTH / 2 + 0.02);
  group.add(base, hut, roof, door, window);

  // The mast, red with white bands, and the radar ball on top.
  const mast = block(0.2, MAST_HEIGHT, 0.2, MAST_COLOR);
  mast.position.set(MAST_OFFSET, MAST_HEIGHT / 2, 0);
  group.add(mast);
  for (const y of [1.4, 3.0]) {
    const stripe = block(0.22, 0.6, 0.22, MAST_STRIPE_COLOR);
    stripe.position.set(MAST_OFFSET, y, 0);
    group.add(stripe);
  }
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_RADIUS, 10, 8),
    flatMaterial(MAST_STRIPE_COLOR),
  );
  ball.position.set(MAST_OFFSET, MAST_HEIGHT + 0.2, 0);
  ball.castShadow = true;
  group.add(ball);

  // A cup anemometer on the roof: three arms with a cup on each end.
  group.add(pole(0.8, -1.0, roofTop, -0.6));
  const rotor = new THREE.Group();
  rotor.position.set(-1.0, roofTop + 0.8, -0.6);
  const cup = new THREE.SphereGeometry(0.09, 6, 4);
  const cupMaterial = flatMaterial(STEEL_COLOR);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i / 3) * Math.PI * 2;
    const rod = block(0.4, 0.03, 0.03, STEEL_COLOR);
    rod.position.x = 0.2;
    const end = new THREE.Mesh(cup, cupMaterial);
    end.position.x = 0.4;
    arm.add(rod, end);
    rotor.add(arm);
  }
  group.add(rotor);

  // A wind sock on its own pole, swinging slowly with the wind.
  group.add(pole(1.2, 1.1, roofTop, -0.8));
  const sock = new THREE.Group();
  sock.position.set(1.1, roofTop + 1.15, -0.8);
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.8, 8, 1, true),
    flatMaterial(SOCK_COLOR, { side: THREE.DoubleSide }),
  );
  cone.rotation.z = Math.PI / 2;
  cone.position.x = -0.4;
  cone.castShadow = true;
  sock.add(cone);
  group.add(sock);

  // A solar panel tilted toward the sun.
  const panel = block(1.1, 0.05, 0.8, PANEL_COLOR);
  panel.position.set(0.1, roofTop + 0.35, 0.6);
  panel.rotation.x = -0.5;
  group.add(panel, pole(0.3, 0.1, roofTop, 0.6));

  return {
    object: group,
    update(time) {
      rotor.rotation.y = time * ROTOR_SPEED;
      sock.rotation.y = Math.sin(time * SOCK_RATE) * SOCK_SWAY;
    },
  };
}
