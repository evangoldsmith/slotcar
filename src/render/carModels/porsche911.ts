// Porsche 911 (993): a low, rounded body. The front wings stand up above a
// hood that dips between them, each carrying a sloped oval headlight. The
// teardrop roof flows straight down into the engine lid, the rear hips are
// much wider than the nose, and a red light bar runs across the tail.

import * as THREE from 'three';
import type { CarPaint } from '../../sim/carStats';
import {
  addBox,
  addLoft,
  addMesh,
  addRoundel,
  addWheels,
  carMaterials,
  type Axle,
  type CarModel,
  type LoftSection,
} from './parts';

/**
 * Lower body, nose to tail. Each outline runs from the sill, out over the
 * wing, to the hood or engine lid at the center line. The hood sits lower
 * than the wing tops, so the wings read as two rounded humps.
 */
const BODY: readonly LoftSection[] = [
  {
    z: 0.28,
    outline: [
      [0.5, 0.13],
      [0.55, 0.22],
      [0.55, 0.3],
      [0.5, 0.35],
      [0.4, 0.37],
      [0.26, 0.34],
      [0, 0.33],
    ],
  },
  {
    z: 0.16,
    outline: [
      [0.58, 0.12],
      [0.62, 0.22],
      [0.63, 0.33],
      [0.58, 0.42],
      [0.45, 0.45],
      [0.27, 0.39],
      [0, 0.38],
    ],
  },
  {
    z: -0.36,
    outline: [
      [0.63, 0.14],
      [0.67, 0.25],
      [0.68, 0.38],
      [0.63, 0.48],
      [0.48, 0.52],
      [0.29, 0.45],
      [0, 0.44],
    ],
  },
  {
    z: -0.66,
    outline: [
      [0.61, 0.13],
      [0.64, 0.25],
      [0.65, 0.38],
      [0.62, 0.48],
      [0.5, 0.52],
      [0.3, 0.51],
      [0, 0.51],
    ],
  },
  {
    z: -1.2,
    outline: [
      [0.6, 0.13],
      [0.63, 0.25],
      [0.65, 0.38],
      [0.62, 0.49],
      [0.52, 0.53],
      [0.3, 0.53],
      [0, 0.53],
    ],
  },
  {
    z: -1.74,
    outline: [
      [0.68, 0.14],
      [0.72, 0.27],
      [0.74, 0.4],
      [0.69, 0.52],
      [0.53, 0.57],
      [0.3, 0.56],
      [0, 0.56],
    ],
  },
  {
    z: -2.04,
    outline: [
      [0.63, 0.14],
      [0.66, 0.25],
      [0.67, 0.36],
      [0.63, 0.46],
      [0.5, 0.5],
      [0.3, 0.51],
      [0, 0.51],
    ],
  },
  {
    z: -2.2,
    outline: [
      [0.56, 0.15],
      [0.58, 0.23],
      [0.59, 0.32],
      [0.56, 0.39],
      [0.45, 0.42],
      [0.3, 0.43],
      [0, 0.43],
    ],
  },
];

/** Glasshouse front half: upright windshield and the side windows. */
const CABIN_GLASS: readonly LoftSection[] = [
  {
    z: -0.64,
    outline: [
      [0.55, 0.51],
      [0.53, 0.515],
      [0.4, 0.52],
      [0, 0.52],
    ],
  },
  {
    z: -0.98,
    outline: [
      [0.56, 0.52],
      [0.52, 0.7],
      [0.4, 0.83],
      [0, 0.85],
    ],
  },
  {
    z: -1.3,
    outline: [
      [0.57, 0.53],
      [0.53, 0.7],
      [0.41, 0.83],
      [0, 0.85],
    ],
  },
];
/** The fastback: body-colored roof sides sweeping down into the engine lid. */
const FASTBACK: readonly LoftSection[] = [
  {
    z: -1.3,
    outline: [
      [0.57, 0.53],
      [0.53, 0.7],
      [0.41, 0.83],
      [0, 0.85],
    ],
  },
  {
    z: -1.66,
    outline: [
      [0.6, 0.55],
      [0.55, 0.66],
      [0.42, 0.74],
      [0, 0.76],
    ],
  },
  {
    z: -2.04,
    outline: [
      [0.56, 0.51],
      [0.53, 0.53],
      [0.42, 0.55],
      [0, 0.56],
    ],
  },
];
/** Rear window, a pane lying on the top of the fastback slope. */
const REAR_WINDOW: readonly LoftSection[] = [
  {
    z: -1.33,
    outline: [
      [0.32, 0.842],
      [0, 0.856],
    ],
  },
  {
    z: -1.64,
    outline: [
      [0.34, 0.77],
      [0, 0.773],
    ],
  },
];
/** Roof panel over the front of the cabin. */
const ROOF: readonly LoftSection[] = [-0.96, -1.32].map((z) => ({
  z,
  outline: [
    [0.42, 0.815],
    [0.41, 0.835],
    [0, 0.862],
  ],
}));
const ROOF_TOP = 0.862;

const AXLES: readonly Axle[] = [
  { halfTrack: 0.57, z: -0.36, radius: 0.25, width: 0.26 },
  { halfTrack: 0.62, z: -1.74, radius: 0.27, width: 0.32 },
];
const RIMS = { size: 0.72, spokes: 5 };

export function createPorsche911Model(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);

  addLoft(root, m.body, BODY);
  addLoft(root, m.glass, CABIN_GLASS);
  addLoft(root, m.body, FASTBACK);
  addLoft(root, m.glass, REAR_WINDOW);
  addLoft(root, m.body, ROOF);

  for (const side of [-1, 1]) {
    // Oval headlight, tipped back to follow the front of the wing.
    const lamp = addMesh(
      root,
      new THREE.CylinderGeometry(0.095, 0.095, 0.09, 14).rotateX(Math.PI / 2 - 0.8),
      m.headlight,
      side * 0.44,
      0.415,
      0.215,
    );
    lamp.castShadow = false;
    // Indicator and fog lamp strip in the bumper, and a black corner intake.
    addBox(root, m.headlight, [0.16, 0.035, 0.03], [side * 0.36, 0.25, 0.29]).castShadow = false;
    addBox(root, m.black, [0.12, 0.06, 0.03], [side * 0.36, 0.17, 0.285]);
    addBox(root, m.black, [0.05, 0.05, 0.1], [side * 0.6, 0.6, -0.72]); // mirror
    // Accent sill stripe, like the door decal on the reference car.
    addBox(root, m.accent, [0.02, 0.04, 0.9], [side * 0.655, 0.2, -1.05]);
  }
  addBox(root, m.black, [0.36, 0.04, 0.03], [0, 0.2, 0.285]); // number-plate recess

  // Tail: full-width red light bar, lip spoiler line and twin exhausts.
  addBox(root, m.taillight, [1.0, 0.06, 0.03], [0, 0.34, -2.205]).castShadow = false;
  addBox(root, m.black, [0.86, 0.03, 0.03], [0, 0.4, -2.2]);
  for (const side of [-1, 1]) {
    const tip = addMesh(
      root,
      new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8).rotateX(Math.PI / 2),
      m.chrome,
      side * 0.22,
      0.17,
      -2.22,
    );
    tip.castShadow = false;
  }

  addRoundel(root, paint.number, paint.accent, 0.16, ROOF_TOP + 0.004, -1.14);
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -0.96 };
}
