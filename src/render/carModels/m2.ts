// BMW M2 (G87): a short, wide, boxy coupe. Big upright kidney grille with
// black bumper intakes below, slim angular headlights, boxy flared arches
// over both axles, a dark roof in the accent color, a notchback trunk with a
// small lip, and quad exhausts in a black diffuser.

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
 * shoulder crease, to the hood or trunk top at the center line. The sections
 * over the axles are wider: the flared arches.
 */
const BODY: readonly LoftSection[] = [
  {
    z: 0.3,
    outline: [
      [0.54, 0.13],
      [0.58, 0.24],
      [0.58, 0.42],
      [0.5, 0.49],
      [0.2, 0.5],
      [0, 0.5],
    ],
  },
  {
    z: 0.2,
    outline: [
      [0.63, 0.13],
      [0.67, 0.26],
      [0.67, 0.47],
      [0.59, 0.54],
      [0.24, 0.55],
      [0, 0.55],
    ],
  },
  {
    z: -0.36,
    outline: [
      [0.7, 0.15],
      [0.74, 0.3],
      [0.73, 0.5],
      [0.62, 0.58],
      [0.26, 0.58],
      [0, 0.58],
    ],
  },
  {
    z: -0.64,
    outline: [
      [0.65, 0.14],
      [0.67, 0.3],
      [0.67, 0.52],
      [0.6, 0.6],
      [0.26, 0.61],
      [0, 0.61],
    ],
  },
  {
    z: -1.16,
    outline: [
      [0.63, 0.14],
      [0.66, 0.3],
      [0.66, 0.52],
      [0.6, 0.6],
      [0.26, 0.61],
      [0, 0.61],
    ],
  },
  {
    z: -1.68,
    outline: [
      [0.71, 0.15],
      [0.75, 0.3],
      [0.74, 0.52],
      [0.63, 0.62],
      [0.28, 0.63],
      [0, 0.63],
    ],
  },
  {
    z: -1.98,
    outline: [
      [0.64, 0.14],
      [0.67, 0.28],
      [0.66, 0.5],
      [0.59, 0.62],
      [0.26, 0.64],
      [0, 0.64],
    ],
  },
  {
    z: -2.12,
    outline: [
      [0.58, 0.15],
      [0.6, 0.26],
      [0.6, 0.46],
      [0.54, 0.56],
      [0.24, 0.58],
      [0, 0.58],
    ],
  },
];

/** Glasshouse front half: raked windshield and side windows up to the roof's back edge. */
const CABIN_GLASS: readonly LoftSection[] = [
  {
    z: -0.64,
    outline: [
      [0.57, 0.6],
      [0.53, 0.605],
      [0, 0.62],
    ],
  },
  {
    z: -0.98,
    outline: [
      [0.57, 0.6],
      [0.47, 0.9],
      [0, 0.92],
    ],
  },
  {
    z: -1.5,
    outline: [
      [0.58, 0.61],
      [0.47, 0.9],
      [0, 0.92],
    ],
  },
];
/** Body-colored rear pillars sloping down onto the trunk. */
const REAR_PILLARS: readonly LoftSection[] = [
  {
    z: -1.5,
    outline: [
      [0.58, 0.61],
      [0.47, 0.9],
      [0, 0.92],
    ],
  },
  {
    z: -1.88,
    outline: [
      [0.58, 0.62],
      [0.54, 0.625],
      [0, 0.64],
    ],
  },
];
/** The rear window, a flat pane lying on the pillars' slope. */
const REAR_WINDOW: readonly LoftSection[] = [
  {
    z: -1.53,
    outline: [
      [0.38, 0.9],
      [0, 0.915],
    ],
  },
  {
    z: -1.83,
    outline: [
      [0.44, 0.67],
      [0, 0.68],
    ],
  },
];

/** The roof panel, lying on the cabin between the windshield and rear window. */
const ROOF: readonly LoftSection[] = [-0.96, -1.52].map((z) => ({
  z,
  outline: [
    [0.48, 0.885],
    [0.48, 0.905],
    [0, 0.93],
  ],
}));
const ROOF_TOP = 0.93;

const AXLES: readonly Axle[] = [
  { halfTrack: 0.62, z: -0.36, radius: 0.26, width: 0.3 },
  { halfTrack: 0.63, z: -1.68, radius: 0.27, width: 0.32 },
];
const RIMS = { size: 0.7, spokes: 5 };

export function createM2Model(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);

  addLoft(root, m.body, BODY);
  addLoft(root, m.glass, CABIN_GLASS);
  addLoft(root, m.body, REAR_PILLARS);
  addLoft(root, m.glass, REAR_WINDOW);
  addLoft(root, m.accent, ROOF);

  // Front: two big upright kidneys, a wide black intake under them, side
  // intakes at the corners and the slim, angled headlights.
  for (const side of [-1, 1]) {
    addBox(root, m.chrome, [0.2, 0.17, 0.03], [side * 0.12, 0.35, 0.31]); // kidney frame
    addBox(root, m.black, [0.17, 0.14, 0.03], [side * 0.12, 0.35, 0.32]);
    addBox(root, m.black, [0.14, 0.17, 0.03], [side * 0.42, 0.22, 0.31]); // corner intake
    const lamp = addBox(root, m.headlight, [0.24, 0.06, 0.08], [side * 0.39, 0.46, 0.29]);
    lamp.rotation.z = side * -0.18;
    lamp.castShadow = false;
    addBox(root, m.black, [0.05, 0.05, 0.12], [side * 0.62, 0.66, -0.7]); // mirror
  }
  addBox(root, m.black, [0.5, 0.08, 0.03], [0, 0.17, 0.31]); // lower intake
  addBox(root, m.black, [1.08, 0.03, 0.08], [0, 0.125, 0.3]); // splitter

  // Rear: trunk lip, wide taillights, diffuser and quad exhausts.
  addBox(root, m.accent, [0.98, 0.03, 0.1], [0, 0.655, -2.0]);
  addBox(root, m.black, [0.96, 0.1, 0.05], [0, 0.17, -2.12]);
  for (const side of [-1, 1]) {
    const tail = addBox(root, m.taillight, [0.3, 0.07, 0.03], [side * 0.38, 0.5, -2.125]);
    tail.castShadow = false;
    for (const x of [0.3, 0.42]) {
      const tip = addMesh(
        root,
        new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8).rotateX(Math.PI / 2),
        m.chrome,
        side * x,
        0.17,
        -2.16,
      );
      tip.castShadow = false;
    }
  }

  addRoundel(
    root,
    paint.number,
    paint.accent === paint.body ? '#1d2433' : paint.body,
    0.19,
    ROOF_TOP + 0.004,
    -1.24,
  );
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -0.92 };
}
