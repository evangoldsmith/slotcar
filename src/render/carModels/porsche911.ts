// Porsche 911: a low, rounded body with round headlights on the front wings,
// a short cabin and the long sloping rear over the engine, a ducktail spoiler
// in the accent color and a full-width light bar across the tail.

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

const WIDTH = 1.26;
const CABIN_SHARE = 0.8;

/** Lower body: low nose, rising wings, then the long slope down over the engine. */
const BODY: Profile = [
  [0.26, 0.13],
  [0.3, 0.24],
  [0.22, 0.34],
  [-0.1, 0.42],
  [-0.62, 0.46],
  [-1.5, 0.5],
  [-1.72, 0.58],
  [-2.02, 0.5],
  [-2.18, 0.4],
  [-2.2, 0.14],
];
/** Glass: steep short windshield, small roof and the famous fastback slope. */
const CABIN: Profile = [
  [-0.6, 0.45],
  [-1.0, 0.73],
  [-1.3, 0.74],
  [-1.76, 0.57],
  [-1.5, 0.49],
];
const ROOF_Y = 0.75;

const AXLES: readonly Axle[] = [
  { halfTrack: 0.56, z: -0.32, radius: 0.26, width: 0.25 },
  { halfTrack: 0.6, z: -1.74, radius: 0.3, width: 0.34 },
];

export function createPorsche911Model(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);

  addProfile(root, m.body, BODY, WIDTH);
  addProfile(root, m.glass, CABIN, WIDTH * CABIN_SHARE);
  addBox(root, m.body, [WIDTH * CABIN_SHARE + 0.02, 0.05, 0.36], [0, ROOF_Y - 0.02, -1.15]); // roof
  // Accent stripe down the middle, nose to roof.
  addBox(root, m.accent, [0.18, 0.02, 0.86], [0, 0.45, -0.18]);

  // Round headlights standing up on the front wings.
  for (const side of [-1, 1]) {
    const lamp = addMesh(
      root,
      new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12).rotateX(Math.PI / 2 - 0.35),
      m.headlight,
      side * 0.4,
      0.37,
      0.14,
    );
    lamp.castShadow = false;
  }

  // Ducktail spoiler and full-width tail light bar.
  addBox(root, m.accent, [WIDTH - 0.12, 0.06, 0.24], [0, 0.6, -1.98]);
  addBox(root, m.taillight, [WIDTH - 0.06, 0.05, 0.04], [0, 0.36, -2.19]);
  for (const side of [-1, 1]) {
    addBox(root, m.chrome, [0.1, 0.07, 0.1], [side * 0.18, 0.17, -2.22]);
  }

  addRoundel(root, paint.number, paint.accent, 0.17, ROOF_Y + 0.006, -1.15);
  return { root, wheels: addWheels(root, AXLES), centerZ: -0.97 };
}
