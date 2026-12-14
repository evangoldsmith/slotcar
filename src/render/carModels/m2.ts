// BMW M2: a short, wide two-door coupe with a notchback trunk, flared wheel
// arches, a black kidney grille, an accent-colored roof and a small trunk lip.

import * as THREE from 'three';
import type { CarPaint } from '../../sim/carStats';
import {
  addBox,
  addProfile,
  addRoundel,
  addWheels,
  carMaterials,
  type Axle,
  type CarModel,
  type Profile,
} from './parts';

const WIDTH = 1.3;
const CABIN_SHARE = 0.84;

/** Lower body: short nose, long hood, notchback trunk. */
const BODY: Profile = [
  [0.22, 0.12],
  [0.25, 0.3],
  [0.15, 0.42],
  [-0.62, 0.48],
  [-1.72, 0.5],
  [-2.02, 0.52],
  [-2.1, 0.46],
  [-2.1, 0.14],
];
/** Glass: low coupe roof with a sloped rear window down to the trunk. */
const CABIN: Profile = [
  [-0.6, 0.47],
  [-1.04, 0.76],
  [-1.5, 0.76],
  [-1.8, 0.5],
];
const ROOF_Y = 0.78;

const AXLES: readonly Axle[] = [
  { halfTrack: 0.6, z: -0.36, radius: 0.28, width: 0.28 },
  { halfTrack: 0.62, z: -1.68, radius: 0.29, width: 0.32 },
];

export function createM2Model(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);

  addProfile(root, m.body, BODY, WIDTH);
  addProfile(root, m.glass, CABIN, WIDTH * CABIN_SHARE);
  addBox(root, m.accent, [WIDTH * CABIN_SHARE + 0.02, 0.05, 0.5], [0, ROOF_Y - 0.02, -1.27]); // roof

  // Flared arches: the M2's wide, muscular stance.
  for (const axle of AXLES) {
    for (const side of [-1, 1]) {
      addBox(
        root,
        m.body,
        [0.1, 0.16, 0.62],
        [side * (WIDTH / 2 + 0.03), axle.radius + 0.16, axle.z],
      );
    }
  }

  // Kidney grille, lights, trunk lip and quad exhausts.
  for (const side of [-1, 1]) {
    addBox(root, m.black, [0.16, 0.1, 0.04], [side * 0.1, 0.32, 0.24]);
    addBox(root, m.headlight, [0.26, 0.07, 0.04], [side * 0.42, 0.36, 0.22]);
    addBox(root, m.taillight, [0.3, 0.08, 0.04], [side * 0.42, 0.44, -2.11]);
    for (const x of [0.36, 0.48]) {
      addBox(root, m.chrome, [0.07, 0.07, 0.1], [side * x, 0.16, -2.13]);
    }
  }
  addBox(root, m.accent, [WIDTH - 0.1, 0.04, 0.12], [0, 0.545, -2.02]);

  addRoundel(
    root,
    paint.number,
    paint.accent === paint.body ? '#1d2433' : paint.body,
    0.2,
    ROOF_Y + 0.006,
    -1.27,
  );
  return { root, wheels: addWheels(root, AXLES), centerZ: -0.94 };
}
