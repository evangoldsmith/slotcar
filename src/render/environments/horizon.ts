// The far horizon around the woods: a ring of blue-grey mountains (the tall
// ones snow-capped) and, closer in, low green hills. Not fogged, so they
// read as distant shapes rather than vanishing.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { flatMaterial } from '../materials';

const HORIZON_SEED = 11;

const MOUNTAIN_COUNT = 28;
const MOUNTAIN_COLOR = 0x8eabc6;
const SNOW_COLOR = 0xf1f6fa;
const MOUNTAIN_MIN_DISTANCE = 950;
const MOUNTAIN_DISTANCE_RANGE = 280;
const MOUNTAIN_MIN_HEIGHT = 170;
const MOUNTAIN_HEIGHT_RANGE = 200;
const MOUNTAIN_MIN_RADIUS = 140;
const MOUNTAIN_RADIUS_RANGE = 170;
/** Mountains are sunk this far so their bases hide below the horizon, units. */
const MOUNTAIN_SINK = 20;
/** Mountains taller than this get a snow cap, units. */
const SNOW_MIN_HEIGHT = 230;
/** The cap is this share of the mountain's size. */
const SNOW_SHARE = 0.3;

const HILL_COUNT = 24;
const HILL_COLOR = 0x7cbf66;
const HILL_MIN_DISTANCE = 250;
const HILL_DISTANCE_RANGE = 230;
const HILL_MIN_SIZE = 40;
const HILL_SIZE_RANGE = 60;

export function addWoodsHorizon(scene: THREE.Scene): void {
  const random = createRng(HORIZON_SEED);
  const rock = flatMaterial(MOUNTAIN_COLOR, { fog: false });
  const snow = flatMaterial(SNOW_COLOR, { fog: false });
  for (let i = 0; i < MOUNTAIN_COUNT; i++) {
    const angle = random() * Math.PI * 2;
    const distance = MOUNTAIN_MIN_DISTANCE + random() * MOUNTAIN_DISTANCE_RANGE;
    const height = MOUNTAIN_MIN_HEIGHT + random() * MOUNTAIN_HEIGHT_RANGE;
    const radius = MOUNTAIN_MIN_RADIUS + random() * MOUNTAIN_RADIUS_RANGE;
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), rock);
    mountain.position.set(
      Math.cos(angle) * distance,
      height / 2 - MOUNTAIN_SINK,
      Math.sin(angle) * distance,
    );
    mountain.rotation.y = random();
    scene.add(mountain);
    if (height > SNOW_MIN_HEIGHT) {
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(radius * SNOW_SHARE, height * SNOW_SHARE, 6),
        snow,
      );
      const peak = height - MOUNTAIN_SINK;
      cap.position.set(
        mountain.position.x,
        peak - (height * SNOW_SHARE) / 2 + 0.5,
        mountain.position.z,
      );
      cap.rotation.y = mountain.rotation.y;
      scene.add(cap);
    }
  }

  const hillMaterial = flatMaterial(HILL_COLOR);
  const hill = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < HILL_COUNT; i++) {
    const angle = random() * Math.PI * 2;
    const distance = HILL_MIN_DISTANCE + random() * HILL_DISTANCE_RANGE;
    const size = HILL_MIN_SIZE + random() * HILL_SIZE_RANGE;
    const mesh = new THREE.Mesh(hill, hillMaterial);
    mesh.scale.set(size * 1.6, size * 0.45, size);
    mesh.position.set(Math.cos(angle) * distance, -size * 0.08, Math.sin(angle) * distance);
    mesh.rotation.y = random() * 3;
    scene.add(mesh);
  }
}
