// Porsche 911 (early, long-hood): a narrow, rounded body. Round headlights
// stand up at the front of each wing with the hood dipping between them.
// The glasshouse is small and upright with chrome trim, and the roof flows
// in one long curve down to a louvered engine lid. Chrome bumpers with
// overriders at both ends, small round indicators, silver five-spoke rims.

import * as THREE from 'three';
import type { CarPaint } from '../../sim/carStats';
import { flatMaterial } from '../materials';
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
  type WheelArch,
} from './parts';

/**
 * Lower body, nose to tail. Each outline runs from the sill, over the round
 * shoulder of the wing, to the hood or engine lid at the center line. At the
 * front the wing tops stand well above the hood, so the wings read as two
 * humps carrying the headlights; the rear hips are a little wider than the nose.
 */
const BODY: readonly LoftSection[] = [
  {
    z: 0.25,
    outline: [
      [0.42, 0.16],
      [0.46, 0.21],
      [0.47, 0.26],
      [0.44, 0.3],
      [0.36, 0.315],
      [0.2, 0.305],
      [0, 0.3],
    ],
  },
  // Just ahead of the headlights the wing drops to below the lamps, so the
  // front of the wing is a short upright face the lamps stand in front of.
  {
    z: 0.16,
    outline: [
      [0.54, 0.14],
      [0.58, 0.23],
      [0.59, 0.29],
      [0.56, 0.3],
      [0.46, 0.305],
      [0.3, 0.31],
      [0, 0.32],
    ],
  },
  {
    z: 0.13,
    outline: [
      [0.54, 0.14],
      [0.58, 0.23],
      [0.59, 0.33],
      [0.56, 0.43],
      [0.46, 0.48],
      [0.3, 0.38],
      [0, 0.35],
    ],
  },
  {
    z: -0.08,
    outline: [
      [0.58, 0.14],
      [0.62, 0.25],
      [0.63, 0.37],
      [0.6, 0.48],
      [0.48, 0.53],
      [0.31, 0.44],
      [0, 0.41],
    ],
  },
  {
    z: -0.38,
    outline: [
      [0.6, 0.15],
      [0.64, 0.26],
      [0.65, 0.38],
      [0.62, 0.49],
      [0.5, 0.54],
      [0.32, 0.475],
      [0, 0.45],
    ],
  },
  {
    z: -0.72,
    outline: [
      [0.58, 0.14],
      [0.62, 0.26],
      [0.63, 0.37],
      [0.6, 0.47],
      [0.5, 0.515],
      [0.31, 0.508],
      [0, 0.505],
    ],
  },
  {
    z: -1.3,
    outline: [
      [0.58, 0.14],
      [0.62, 0.26],
      [0.63, 0.37],
      [0.6, 0.47],
      [0.51, 0.512],
      [0.31, 0.508],
      [0, 0.505],
    ],
  },
  {
    z: -1.72,
    outline: [
      [0.63, 0.15],
      [0.67, 0.27],
      [0.68, 0.39],
      [0.64, 0.53],
      [0.53, 0.56],
      [0.31, 0.54],
      [0, 0.535],
    ],
  },
  {
    z: -2.02,
    outline: [
      [0.59, 0.15],
      [0.63, 0.26],
      [0.63, 0.37],
      [0.59, 0.47],
      [0.49, 0.5],
      [0.3, 0.5],
      [0, 0.5],
    ],
  },
  {
    z: -2.2,
    outline: [
      [0.5, 0.17],
      [0.53, 0.24],
      [0.54, 0.31],
      [0.5, 0.37],
      [0.41, 0.4],
      [0.27, 0.41],
      [0, 0.41],
    ],
  },
];

/** The small glasshouse: windshield, then side windows back to where the fastback starts. */
const GLASS: readonly LoftSection[] = [
  {
    z: -0.6,
    outline: [
      [0.5, 0.49],
      [0.48, 0.495],
      [0.4, 0.497],
      [0, 0.49],
    ],
  },
  {
    z: -1.04,
    outline: [
      [0.51, 0.5],
      [0.48, 0.67],
      [0.39, 0.81],
      [0, 0.84],
    ],
  },
  {
    z: -1.46,
    outline: [
      [0.52, 0.5],
      [0.49, 0.67],
      [0.4, 0.81],
      [0, 0.84],
    ],
  },
];
/** Body-colored fastback: the roof sides curving down to the engine lid. */
const FASTBACK: readonly LoftSection[] = [
  {
    z: -1.46,
    outline: [
      [0.52, 0.5],
      [0.49, 0.67],
      [0.4, 0.81],
      [0, 0.84],
    ],
  },
  {
    z: -1.72,
    outline: [
      [0.53, 0.52],
      [0.5, 0.63],
      [0.41, 0.73],
      [0, 0.755],
    ],
  },
  {
    z: -2.02,
    outline: [
      [0.5, 0.48],
      [0.47, 0.52],
      [0.4, 0.56],
      [0, 0.575],
    ],
  },
  {
    z: -2.18,
    outline: [
      [0.45, 0.41],
      [0.43, 0.43],
      [0.36, 0.45],
      [0, 0.455],
    ],
  },
];
/** Rear window, a pane on the upper part of the fastback slope. */
const REAR_WINDOW: readonly LoftSection[] = [
  {
    z: -1.49,
    outline: [
      [0.3, 0.825],
      [0, 0.838],
    ],
  },
  {
    z: -1.72,
    outline: [
      [0.32, 0.745],
      [0, 0.756],
    ],
  },
];
/** Roof panel over the cabin. */
const ROOF: readonly LoftSection[] = [-1.02, -1.48].map((z) => ({
  z,
  outline: [
    [0.4, 0.795],
    [0.39, 0.815],
    [0, 0.843],
  ],
}));
const ROOF_TOP = 0.843;

const AXLES: readonly Axle[] = [
  { halfTrack: 0.5, z: -0.38, radius: 0.235, width: 0.22 },
  { halfTrack: 0.52, z: -1.72, radius: 0.245, width: 0.24 },
];
/** Round wheel openings just bigger than the tyres, so the wheels show under the wings. */
const ARCHES: readonly WheelArch[] = [
  { z: -0.38, y: 0.235, radius: 0.245 },
  { z: -1.72, y: 0.245, radius: 0.255 },
];
/** Polished five-spoke rims with dark centers. */
const RIMS = { size: 0.74, spokes: 5 };

const INDICATOR_COLOR = 0xffa23a;
const HEADLIGHT_RADIUS = 0.088;
/** How far the headlights lean back from upright, radians. */
const HEADLIGHT_TILT = 0.25;

export function createPorsche911Model(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);
  const indicator = flatMaterial(INDICATOR_COLOR);

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.glass, GLASS);
  addLoft(root, m.body, FASTBACK);
  addLoft(root, m.glass, REAR_WINDOW);
  addLoft(root, m.body, ROOF);

  for (const side of [-1, 1]) {
    // Round headlight with a chrome ring, standing up at the front of the wing.
    // It stands in front of the wing's upright face, with a short body-colored
    // housing behind it reaching back into the wing.
    const lampTilt = Math.PI / 2 - HEADLIGHT_TILT;
    const housing = addMesh(
      root,
      new THREE.CylinderGeometry(
        HEADLIGHT_RADIUS + 0.014,
        HEADLIGHT_RADIUS + 0.02,
        0.16,
        16,
      ).rotateX(lampTilt),
      m.body,
      side * 0.44,
      0.388,
      0.107,
    );
    housing.castShadow = false;
    const lamp = addMesh(
      root,
      new THREE.CylinderGeometry(HEADLIGHT_RADIUS, HEADLIGHT_RADIUS, 0.05, 16).rotateX(lampTilt),
      m.headlight,
      side * 0.44,
      0.405,
      0.175,
    );
    lamp.castShadow = false;
    const ring = addMesh(
      root,
      new THREE.TorusGeometry(HEADLIGHT_RADIUS + 0.006, 0.014, 6, 18),
      m.chrome,
      side * 0.44,
      0.405,
      0.192,
    );
    ring.rotation.x = -HEADLIGHT_TILT;
    ring.castShadow = false;

    // Front: horn grille, round indicator and the bumper's overrider.
    addBox(root, m.black, [0.12, 0.04, 0.03], [side * 0.25, 0.255, 0.262]);
    const blinker = addMesh(
      root,
      new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10).rotateX(Math.PI / 2),
      indicator,
      side * 0.38,
      0.25,
      0.25,
    );
    blinker.castShadow = false;
    addBox(root, m.chrome, [0.05, 0.07, 0.05], [side * 0.2, 0.21, 0.29]);
    addBox(root, m.chrome, [0.05, 0.07, 0.05], [side * 0.2, 0.21, -2.235]);

    // Chrome trim: beltline under the side windows and the roof's drip rail.
    addBox(root, m.chrome, [0.015, 0.02, 0.86], [side * 0.505, 0.512, -1.04]);
    const drip = addBox(root, m.chrome, [0.015, 0.015, 0.46], [side * 0.395, 0.812, -1.25]);
    drip.castShadow = false;
    // Quarter-window divider, leaning in with the glass.
    const pillar = addBox(root, m.chrome, [0.015, 0.17, 0.025], [side * 0.495, 0.585, -1.3]);
    pillar.rotation.z = side * 0.17;

    // Round chrome mirror on a stalk, door handle, accent stripe along the sill.
    addBox(root, m.chrome, [0.06, 0.02, 0.02], [side * 0.6, 0.53, -0.8]);
    const mirror = addMesh(
      root,
      new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10).rotateX(Math.PI / 2),
      m.chrome,
      side * 0.645,
      0.56,
      -0.8,
    );
    mirror.castShadow = false;
    addBox(root, m.chrome, [0.02, 0.02, 0.08], [side * 0.625, 0.43, -1.36]);
    addBox(root, m.accent, [0.02, 0.04, 0.7], [side * 0.63, 0.19, -1.06]);

    // Tail: small taillight on each corner and the exhaust.
    addBox(root, m.taillight, [0.12, 0.06, 0.03], [side * 0.41, 0.34, -2.18]).castShadow = false;
  }

  // Full-width chrome bumpers.
  addBox(root, m.chrome, [0.94, 0.045, 0.05], [0, 0.205, 0.27]);
  addBox(root, m.chrome, [0.94, 0.045, 0.05], [0, 0.205, -2.215]);

  // Engine lid: five black louvers lying on the slope, and the tail badge strip.
  for (let i = 0; i < 5; i++) {
    const louver = addBox(
      root,
      m.black,
      [0.36, 0.008, 0.025],
      [0, 0.535 - i * 0.022, -1.95 - i * 0.035],
    );
    louver.rotation.x = 0.55;
    louver.castShadow = false;
  }
  addBox(root, m.chrome, [0.3, 0.02, 0.02], [0, 0.34, -2.2]);
  const tip = addMesh(
    root,
    new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8).rotateX(Math.PI / 2),
    m.chrome,
    -0.3,
    0.15,
    -2.2,
  );
  tip.castShadow = false;

  addRoundel(root, paint.number, paint.accent, 0.15, ROOF_TOP + 0.004, -1.25);
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -0.95 };
}
