// BMW M3 (E30): a boxy two-door saloon. Quad round headlights sit in a black
// grille band with two small upright kidneys, over a deep air dam with fog
// lights. Square box flares stand out over both axles. The glasshouse is
// upright with black window trim, and the raised trunk carries a big wing
// in the accent color. Silver six-spoke rims in round wheel openings.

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

/** A body cross-section: half-width at the sill and shoulder, shoulder height and top height. */
function section(z: number, halfWidth: number, shoulder: number, top: number): LoftSection {
  return {
    z,
    outline: [
      [halfWidth - 0.03, 0.12],
      [halfWidth, 0.19],
      [halfWidth, 0.32],
      [halfWidth - 0.02, shoulder],
      [halfWidth - 0.26, top - 0.01],
      [0, top],
    ],
  };
}

/** Plain body width, and the extra width of the box flares over the wheels. */
const HALF_WIDTH = 0.66;
const FLARE = 0.06;

/**
 * Lower body, nose to tail. Pairs of sections a few centimeters apart make
 * the flares step out square instead of tapering. The top rises gently from
 * the hood to the raised trunk.
 */
const BODY: readonly LoftSection[] = [
  section(0.3, HALF_WIDTH - 0.03, 0.29, 0.3), // air dam front face
  section(0.27, HALF_WIDTH - 0.02, 0.46, 0.48), // grille band
  section(0.08, HALF_WIDTH, 0.49, 0.51),
  section(0.05, HALF_WIDTH + FLARE, 0.49, 0.515), // front flare starts
  section(-0.66, HALF_WIDTH + FLARE, 0.52, 0.545),
  section(-0.69, HALF_WIDTH, 0.52, 0.548), // door
  section(-1.38, HALF_WIDTH, 0.53, 0.56),
  section(-1.41, HALF_WIDTH + FLARE, 0.53, 0.562), // rear flare starts
  section(-2.02, HALF_WIDTH + FLARE, 0.56, 0.6),
  section(-2.06, HALF_WIDTH + 0.02, 0.56, 0.6),
  section(-2.18, HALF_WIDTH - 0.01, 0.5, 0.53), // rear panel
];

/** Upright glasshouse: windshield, then side windows to the C-pillar. */
const GLASS: readonly LoftSection[] = [
  {
    z: -0.55,
    outline: [
      [0.6, 0.54],
      [0.58, 0.545],
      [0.46, 0.548],
      [0, 0.548],
    ],
  },
  {
    z: -0.9,
    outline: [
      [0.6, 0.55],
      [0.57, 0.76],
      [0.5, 0.9],
      [0, 0.92],
    ],
  },
  {
    z: -1.6,
    outline: [
      [0.61, 0.56],
      [0.58, 0.76],
      [0.51, 0.9],
      [0, 0.92],
    ],
  },
];
/** Body-colored C-pillars, sloping steeply down onto the raised trunk. */
const C_PILLARS: readonly LoftSection[] = [
  {
    z: -1.6,
    outline: [
      [0.61, 0.56],
      [0.58, 0.76],
      [0.51, 0.9],
      [0, 0.92],
    ],
  },
  {
    z: -1.86,
    outline: [
      [0.64, 0.585],
      [0.6, 0.59],
      [0.47, 0.595],
      [0, 0.598],
    ],
  },
];
/** Rear window, a pane on the C-pillars' slope. */
const REAR_WINDOW: readonly LoftSection[] = [
  {
    z: -1.63,
    outline: [
      [0.43, 0.895],
      [0, 0.91],
    ],
  },
  {
    z: -1.83,
    outline: [
      [0.47, 0.64],
      [0, 0.645],
    ],
  },
];
/** Flat roof panel. */
const ROOF: readonly LoftSection[] = [-0.88, -1.62].map((z) => ({
  z,
  outline: [
    [0.51, 0.885],
    [0.51, 0.905],
    [0, 0.925],
  ],
}));
const ROOF_TOP = 0.925;

const AXLES: readonly Axle[] = [
  { halfTrack: 0.585, z: -0.3, radius: 0.25, width: 0.26 },
  { halfTrack: 0.59, z: -1.72, radius: 0.25, width: 0.27 },
];
/** Simple silver six-spoke rims with dark centers. */
const RIMS = { size: 0.72, spokes: 6 };
/** Round wheel openings inside the box flares. */
const ARCHES: readonly WheelArch[] = [
  { z: -0.3, y: 0.25, radius: 0.26 },
  { z: -1.72, y: 0.25, radius: 0.26 },
];

const INDICATOR_COLOR = 0xffa23a;
const HEADLIGHT_RADIUS = 0.055;

export function createM3Model(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);
  const indicator = flatMaterial(INDICATOR_COLOR);

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.glass, GLASS);
  addLoft(root, m.body, C_PILLARS);
  addLoft(root, m.glass, REAR_WINDOW);
  addLoft(root, m.body, ROOF);

  // Front: black grille band with quad round headlights and the two kidneys.
  addBox(root, m.black, [1.18, 0.15, 0.03], [0, 0.385, 0.285]);
  for (const side of [-1, 1]) {
    for (const x of [0.3, 0.46]) {
      const lamp = addMesh(
        root,
        new THREE.CylinderGeometry(HEADLIGHT_RADIUS, HEADLIGHT_RADIUS, 0.03, 14).rotateX(
          Math.PI / 2,
        ),
        m.headlight,
        side * x,
        0.39,
        0.3,
      );
      lamp.castShadow = false;
    }
    addBox(root, m.chrome, [0.085, 0.13, 0.02], [side * 0.058, 0.392, 0.302]); // kidney frame
    addBox(root, m.black, [0.06, 0.105, 0.02], [side * 0.058, 0.392, 0.31]);

    // Air dam: fog light, indicator in the corner, black intake.
    addBox(root, m.headlight, [0.13, 0.05, 0.02], [side * 0.34, 0.2, 0.31]).castShadow = false;
    addBox(root, indicator, [0.1, 0.04, 0.02], [side * 0.52, 0.255, 0.3]).castShadow = false;

    // Sides: black window trim, B-pillar, mirror, rub strip, door handle, accent skirt.
    addBox(root, m.black, [0.02, 0.025, 1.05], [side * 0.6, 0.555, -1.075]);
    const pillar = addBox(root, m.black, [0.02, 0.33, 0.05], [side * 0.585, 0.72, -1.3]);
    pillar.rotation.z = side * 0.21;
    const mirror = addBox(root, m.black, [0.08, 0.06, 0.1], [side * 0.66, 0.62, -0.66]);
    mirror.rotation.y = side * -0.3;
    addBox(root, m.black, [0.02, 0.03, 0.66], [side * (HALF_WIDTH + 0.005), 0.37, -1.03]);
    addBox(root, m.black, [0.02, 0.02, 0.08], [side * (HALF_WIDTH + 0.006), 0.46, -1.3]);
    addBox(root, m.accent, [0.03, 0.06, 0.68], [side * (HALF_WIDTH + 0.01), 0.15, -1.03]);

    // Rear: wide taillights, wing end plates and the twin exhaust on one side.
    addBox(root, m.taillight, [0.34, 0.09, 0.03], [side * 0.41, 0.46, -2.18]).castShadow = false;
    addBox(root, indicator, [0.08, 0.09, 0.03], [side * 0.62, 0.46, -2.17]).castShadow = false;
    addBox(root, m.black, [0.04, 0.1, 0.24], [side * 0.6, 0.66, -1.98]);
  }
  addBox(root, m.black, [1.26, 0.06, 0.04], [0, 0.135, 0.31]); // splitter lip
  addBox(root, m.black, [0.42, 0.06, 0.02], [0, 0.2, 0.31]); // lower intake
  addBox(root, m.black, [0.36, 0.09, 0.03], [0, 0.45, -2.18]); // plate panel
  addBox(root, m.black, [1.3, 0.08, 0.05], [0, 0.18, -2.19]); // rear bumper

  // The big decklid wing, raised on its end plates.
  const wing = addBox(root, m.accent, [1.22, 0.035, 0.24], [0, 0.72, -1.98]);
  wing.rotation.x = 0.08;
  addBox(root, m.accent, [1.2, 0.04, 0.05], [0, 0.69, -2.1]); // lip under the wing's trailing edge

  for (const x of [0.3, 0.38]) {
    const tip = addMesh(
      root,
      new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8).rotateX(Math.PI / 2),
      m.chrome,
      x,
      0.14,
      -2.21,
    );
    tip.castShadow = false;
  }

  addRoundel(root, paint.number, paint.accent, 0.19, ROOF_TOP + 0.004, -1.32);
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -0.94 };
}
