// A rowboat bobbing on the lake, toward the far (south) shore.

import * as THREE from 'three';
import type { Lake } from '../../sim/scenery';
import { flatMaterial } from '../materials';

const BOAT_COLOR = 0xffffff;
const BOAT_TRIM_COLOR = 0xff5a4e;
const SEAT_COLOR = 0xb07a4a;
/** Where the boat floats: shares of the lake's radii from its center. */
const BOAT_ACROSS = 0.25;
const BOAT_SOUTH = 0.45;
/** Bob height and rate, units and bobs per second. */
const BOB_HEIGHT = 0.06;
const BOB_RATE = 0.4;

function block(width: number, height: number, depth: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), flatMaterial(color));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Adds the boat; returns its animation step. */
export function addLakeside(scene: THREE.Scene, lake: Lake): (time: number) => void {
  const boat = new THREE.Group();
  const hull = block(1.0, 0.4, 2.4, BOAT_COLOR);
  hull.position.y = 0.2;
  const trim = block(1.04, 0.1, 2.44, BOAT_TRIM_COLOR);
  trim.position.y = 0.38;
  const seat = block(0.9, 0.08, 0.35, SEAT_COLOR);
  seat.position.y = 0.36;
  boat.add(hull, trim, seat);
  boat.position.set(
    lake.center.x + lake.radiusX * BOAT_ACROSS,
    0,
    lake.center.z + lake.radiusZ * BOAT_SOUTH,
  );
  boat.rotation.y = 0.5;
  scene.add(boat);

  return (time) => {
    boat.position.y = Math.sin(time * BOB_RATE * Math.PI * 2) * BOB_HEIGHT - 0.05;
    boat.rotation.z = Math.sin(time * BOB_RATE * Math.PI * 2 + 1) * 0.04;
  };
}
