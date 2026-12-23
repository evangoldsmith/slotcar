// A sky dome that fades from blue overhead to a pale horizon, with puffy toy
// clouds high around the table. Neither is fogged, so both stay crisp.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { addCopies, standing, type Copy } from '../scenery/instances';
import { shapeOf, type ShapePiece } from '../scenery/shapes';

const DOME_RADIUS = 1400;
const ZENITH_COLOR = 0x58ace6;
/** Gradient curve: below 1 the blue reaches further down the dome. */
const GRADIENT_POWER = 0.55;

const CLOUD_SEED = 5;
const CLOUD_COUNT = 28;
const PUFFS_PER_CLOUD = 5;
/** Clouds sit in a ring this far from the center, and this high, units. */
const CLOUD_MIN_DISTANCE = 450;
const CLOUD_DISTANCE_RANGE = 650;
const CLOUD_MIN_HEIGHT = 170;
const CLOUD_HEIGHT_RANGE = 150;
const PUFF_SPACING = 18;
const CLOUD_COLOR = 0xffffff;
const CLOUD_SHADE = 0xb9cfe2;
/** Different clouds; each is seen several times. */
const CLOUD_SHAPES = 4;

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

/** One cloud: a flat-bottomed heap of puffs, white on top and blue-grey below. */
function cloudGeometry(random: () => number): THREE.BufferGeometry {
  const pieces: ShapePiece[] = [];
  const count = PUFFS_PER_CLOUD + Math.floor(random() * 4);
  for (let k = 0; k < count; k++) {
    const t = count === 1 ? 0 : k / (count - 1) - 0.5;
    // Bigger in the middle, smaller at the ends.
    const size = 13 + (1 - Math.abs(t) * 1.6) * 16 + random() * 6;
    pieces.push({
      geometry: new THREE.IcosahedronGeometry(1, 2),
      color: CLOUD_SHADE,
      top: CLOUD_COLOR,
      at: [t * count * PUFF_SPACING, size * 0.42, (random() - 0.5) * 22],
      scale: [size * 1.2, size * 0.78, size],
    });
  }
  const geometry = shapeOf(pieces);
  // Press the undersides flat.
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 0) position.setY(i, position.getY(i) * 0.12);
  }
  return geometry;
}

function addClouds(scene: THREE.Scene): void {
  const random = createRng(CLOUD_SEED);
  // Unlit: their shading is in their colors, so the grass never tints them.
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  for (let shape = 0; shape < CLOUD_SHAPES; shape++) {
    const copies: Copy[] = [];
    for (let i = 0; i < CLOUD_COUNT / CLOUD_SHAPES; i++) {
      const angle = random() * Math.PI * 2;
      const distance = CLOUD_MIN_DISTANCE + random() * CLOUD_DISTANCE_RANGE;
      copies.push({
        matrix: standing(
          Math.cos(angle) * distance,
          CLOUD_MIN_HEIGHT + random() * CLOUD_HEIGHT_RANGE,
          Math.sin(angle) * distance,
          Math.PI / 2 - angle + (random() - 0.5) * 0.7,
          0.8 + random() * 0.7,
        ),
      });
    }
    addCopies(scene, cloudGeometry(random), material, copies, { cell: 4000 });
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
