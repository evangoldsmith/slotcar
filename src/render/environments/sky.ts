// A sky dome that fades from blue overhead to a pale horizon, with puffy toy
// clouds high around the table. Neither is fogged, so both stay crisp.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';

const DOME_RADIUS = 1400;
const ZENITH_COLOR = 0x58ace6;
/** Gradient curve: below 1 the blue reaches further down the dome. */
const GRADIENT_POWER = 0.55;

const CLOUD_SEED = 5;
const CLOUD_COUNT = 20;
const PUFFS_PER_CLOUD = 5;
/** Clouds sit in a ring this far from the center, and this high, units. */
const CLOUD_MIN_DISTANCE = 450;
const CLOUD_DISTANCE_RANGE = 650;
const CLOUD_MIN_HEIGHT = 170;
const CLOUD_HEIGHT_RANGE = 150;
const PUFF_SPACING = 18;
const CLOUD_COLOR = 0xffffff;
/** Glow so the clouds' shaded sides stay light, not grey. */
const CLOUD_GLOW = 0x8796a4;

function addDome(scene: THREE.Scene, horizonColor: number, zenithColor: number): void {
  const geometry = new THREE.SphereGeometry(DOME_RADIUS, 32, 16);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const zenith = new THREE.Color(zenithColor);
  const horizon = new THREE.Color(horizonColor);
  const color = new THREE.Color();
  const colors: number[] = [];
  for (let v = 0; v < position.count; v++) {
    const up = THREE.MathUtils.clamp(position.getY(v) / DOME_RADIUS, 0, 1);
    color.copy(horizon).lerp(zenith, Math.pow(up, GRADIENT_POWER));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  scene.add(new THREE.Mesh(geometry, material));
}

function addClouds(scene: THREE.Scene): void {
  const random = createRng(CLOUD_SEED);
  const material = new THREE.MeshLambertMaterial({
    color: CLOUD_COLOR,
    emissive: CLOUD_GLOW,
    flatShading: true,
    fog: false,
  });
  const puff = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < CLOUD_COUNT; i++) {
    const angle = random() * Math.PI * 2;
    const distance = CLOUD_MIN_DISTANCE + random() * CLOUD_DISTANCE_RANGE;
    const cloud = new THREE.Group();
    for (let k = 0; k < PUFFS_PER_CLOUD; k++) {
      const mesh = new THREE.Mesh(puff, material);
      mesh.position.set((k - 2) * PUFF_SPACING + random() * 8, random() * 8, random() * 14);
      mesh.scale.set(20 + random() * 14, 9 + random() * 7, 14 + random() * 8);
      cloud.add(mesh);
    }
    cloud.position.set(
      Math.cos(angle) * distance,
      CLOUD_MIN_HEIGHT + random() * CLOUD_HEIGHT_RANGE,
      Math.sin(angle) * distance,
    );
    cloud.rotation.y = random() * 3;
    scene.add(cloud);
  }
}

export function addSky(
  scene: THREE.Scene,
  horizonColor: number,
  zenithColor: number = ZENITH_COLOR,
): void {
  addDome(scene, horizonColor, zenithColor);
  addClouds(scene);
}
