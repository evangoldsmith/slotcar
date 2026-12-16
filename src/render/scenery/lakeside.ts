// A wooden jetty on the lake's far shore and a rowboat bobbing beside it.

import * as THREE from 'three';
import type { Lake } from '../../sim/scenery';
import { flatMaterial } from '../materials';

const PLANK_COLOR = 0xb07a4a;
const LEG_COLOR = 0x7a5032;
const JETTY_WIDTH = 1.4;
const JETTY_LENGTH = 4.5;
const JETTY_HEIGHT = 0.35;
/** The jetty reaches this share of its length out over the water. */
const JETTY_OVER_WATER = 0.7;
const BOAT_COLOR = 0xffffff;
const BOAT_TRIM_COLOR = 0xff5a4e;
/** Bob height and rate, units and bobs per second. */
const BOB_HEIGHT = 0.06;
const BOB_RATE = 0.4;

function block(width: number, height: number, depth: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), flatMaterial(color));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Adds the jetty and boat; returns the boat's animation step. */
export function addLakeside(scene: THREE.Scene, lake: Lake): (time: number) => void {
  // The far (south) shore, away from the road.
  const shoreZ = lake.center.z + lake.radiusZ;
  const jetty = new THREE.Group();
  const deck = block(JETTY_WIDTH, 0.12, JETTY_LENGTH, PLANK_COLOR);
  deck.position.y = JETTY_HEIGHT;
  jetty.add(deck);
  for (const x of [-JETTY_WIDTH / 2 + 0.1, JETTY_WIDTH / 2 - 0.1]) {
    for (const z of [-JETTY_LENGTH / 2 + 0.2, 0, JETTY_LENGTH / 2 - 0.2]) {
      const leg = block(0.15, JETTY_HEIGHT, 0.15, LEG_COLOR);
      leg.position.set(x, JETTY_HEIGHT / 2, z);
      jetty.add(leg);
    }
  }
  const jettyZ = shoreZ - JETTY_LENGTH * (JETTY_OVER_WATER - 0.5);
  jetty.position.set(lake.center.x + lake.radiusX * 0.2, 0, jettyZ);
  scene.add(jetty);

  const boat = new THREE.Group();
  const hull = block(1.0, 0.4, 2.4, BOAT_COLOR);
  hull.position.y = 0.2;
  const trim = block(1.04, 0.1, 2.44, BOAT_TRIM_COLOR);
  trim.position.y = 0.38;
  const seat = block(0.9, 0.08, 0.35, PLANK_COLOR);
  seat.position.y = 0.36;
  boat.add(hull, trim, seat);
  const boatX = jetty.position.x + JETTY_WIDTH / 2 + 0.9;
  const boatZ = jettyZ - JETTY_LENGTH * 0.25;
  boat.position.set(boatX, 0, boatZ);
  boat.rotation.y = 0.15;
  scene.add(boat);

  return (time) => {
    boat.position.y = Math.sin(time * BOB_RATE * Math.PI * 2) * BOB_HEIGHT - 0.05;
    boat.rotation.z = Math.sin(time * BOB_RATE * Math.PI * 2 + 1) * 0.04;
  };
}
