// Honda Civic Type R: a tall five-door hatch with a near-vertical tailgate,
// a big rear wing on stilts, a hood scoop, accent-colored lip and side skirts,
// and three exhaust tips in the middle of the rear.

import * as THREE from 'three';
import type { CarPaint } from '../../sim/carStats';
import {
  addBox,
  addMesh,
  addProfile,
  addRoundel,
  addWheels,
  carMaterials,
  type Axle,
  type CarModel,
  type Profile,
} from './parts';

const WIDTH = 1.22;
/** Glasshouse width as a share of body width. */
const CABIN_SHARE = 0.86;

/** Lower body: bumper, hood, flat beltline, upright hatch. */
const BODY: Profile = [
  [0.24, 0.12],
  [0.28, 0.3],
  [0.16, 0.44],
  [-0.55, 0.52],
  [-1.98, 0.54],
  [-2.1, 0.48],
  [-2.12, 0.14],
];
/** Glass: raked windshield, long roof, short steep hatch glass. */
const CABIN: Profile = [
  [-0.52, 0.51],
  [-1.02, 0.84],
  [-1.82, 0.84],
  [-2.06, 0.53],
];
const ROOF_Y = 0.86;

const AXLES: readonly Axle[] = [
  { halfTrack: 0.56, z: -0.34, radius: 0.27, width: 0.26 },
  { halfTrack: 0.56, z: -1.7, radius: 0.27, width: 0.26 },
];

export function createCivicModel(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);

  addProfile(root, m.body, BODY, WIDTH);
  addProfile(root, m.glass, CABIN, WIDTH * CABIN_SHARE);
  addBox(root, m.body, [WIDTH * CABIN_SHARE + 0.02, 0.05, 0.84], [0, ROOF_Y - 0.02, -1.42]); // roof
  addBox(root, m.black, [0.36, 0.06, 0.3], [0, 0.49, -0.24]); // hood scoop

  // Accent: front lip and side skirts, the Type R's red trim.
  addBox(root, m.accent, [WIDTH + 0.02, 0.05, 0.12], [0, 0.13, 0.24]);
  for (const side of [-1, 1]) {
    addBox(root, m.accent, [0.03, 0.06, 0.95], [side * (WIDTH / 2 + 0.01), 0.15, -1.02]);
  }

  // Big rear wing on two stilts at the base of the hatch glass.
  for (const side of [-1, 1]) {
    addBox(root, m.black, [0.05, 0.3, 0.06], [side * 0.34, 0.7, -2.0]);
  }
  addBox(root, m.accent, [WIDTH + 0.06, 0.05, 0.3], [0, 0.87, -2.02]);
  for (const side of [-1, 1]) {
    addBox(root, m.black, [0.04, 0.16, 0.32], [side * (WIDTH / 2 + 0.05), 0.86, -2.02]); // end plates
  }

  // Lights and three center exhaust tips.
  for (const side of [-1, 1]) {
    addBox(root, m.headlight, [0.3, 0.06, 0.04], [side * 0.38, 0.38, 0.25]);
    addBox(root, m.taillight, [0.24, 0.1, 0.04], [side * 0.42, 0.42, -2.1]);
  }
  for (const x of [-0.12, 0, 0.12]) {
    const tip = addMesh(
      root,
      new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8).rotateX(Math.PI / 2),
      m.chrome,
      x,
      0.16,
      -2.14,
    );
    tip.castShadow = false;
  }

  addRoundel(root, paint.number, paint.accent, 0.22, ROOF_Y + 0.006, -1.42);
  return { root, wheels: addWheels(root, AXLES), centerZ: -0.95 };
}
