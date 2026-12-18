// Honda Civic Type R (EK hatch): a short, rounded three-door hatch. Swept-back
// teardrop headlights sit either side of a small mesh grille with the red
// badge, over a bumper with a wide black intake. The glasshouse is long and
// light, with a black B-pillar, a roof that runs right to the back and a small
// spoiler over the steep hatch glass. A black rub strip runs along the doors,
// with an amber side marker ahead of it. White ten-spoke rims in round
// wheel openings.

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

/** A body cross-section: half-width, shoulder height and top height. Rounder than the M3's. */
function section(z: number, halfWidth: number, shoulder: number, top: number): LoftSection {
  return {
    z,
    outline: [
      [halfWidth - 0.04, 0.12],
      [halfWidth, 0.2],
      [halfWidth, Math.min(0.34, shoulder - 0.05)],
      [halfWidth - 0.03, shoulder],
      [halfWidth - 0.14, shoulder + (top - shoulder) * 0.7],
      [halfWidth - 0.32, top - 0.005],
      [0, top],
    ],
  };
}

const HALF_WIDTH = 0.64;

/**
 * Lower body, nose to tail: a low rounded nose, a hood that rises to the
 * windshield, a beltline that climbs gently to the back, and an upright tail.
 */
const BODY: readonly LoftSection[] = [
  section(0.24, HALF_WIDTH - 0.08, 0.27, 0.29), // bumper face
  section(0.19, HALF_WIDTH - 0.04, 0.4, 0.42), // over the headlights
  section(0.0, HALF_WIDTH - 0.01, 0.48, 0.47),
  section(-0.34, HALF_WIDTH, 0.53, 0.52),
  section(-0.62, HALF_WIDTH, 0.545, 0.545), // cowl
  section(-1.2, HALF_WIDTH, 0.57, 0.575),
  section(-1.7, HALF_WIDTH, 0.6, 0.61),
  section(-1.98, HALF_WIDTH - 0.02, 0.615, 0.625),
  section(-2.09, HALF_WIDTH - 0.05, 0.6, 0.615), // top of the tail
  section(-2.12, HALF_WIDTH - 0.08, 0.5, 0.52), // tail panel
];

/** Glasshouse: windshield from just behind the front wheels, then the side glass back to the D-pillar. */
const GLASS: readonly LoftSection[] = [
  {
    z: -0.46,
    outline: [
      [0.6, 0.528],
      [0.58, 0.532],
      [0.46, 0.535],
      [0, 0.535],
    ],
  },
  {
    z: -0.94,
    outline: [
      [0.6, 0.565],
      [0.56, 0.75],
      [0.47, 0.885],
      [0, 0.9],
    ],
  },
  {
    z: -1.8,
    outline: [
      [0.6, 0.605],
      [0.56, 0.76],
      [0.48, 0.865],
      [0, 0.88],
    ],
  },
];
/** Body-colored D-pillars, dropping steeply to the top of the tail. */
const D_PILLARS: readonly LoftSection[] = [
  GLASS[2],
  {
    z: -2.0,
    outline: [
      [0.6, 0.62],
      [0.58, 0.625],
      [0.46, 0.63],
      [0, 0.632],
    ],
  },
];
/** Hatch glass on the D-pillars' slope. */
const HATCH_GLASS: readonly LoftSection[] = [
  {
    z: -1.83,
    outline: [
      [0.44, 0.843],
      [0, 0.855],
    ],
  },
  {
    z: -1.98,
    outline: [
      [0.44, 0.667],
      [0, 0.669],
    ],
  },
];
/** Roof panel, sloping a little toward the back. */
const ROOF: readonly LoftSection[] = [
  {
    z: -0.92,
    outline: [
      [0.48, 0.875],
      [0.48, 0.895],
      [0, 0.915],
    ],
  },
  {
    z: -1.84,
    outline: [
      [0.48, 0.855],
      [0.48, 0.875],
      [0, 0.895],
    ],
  },
];
const ROOF_TOP = 0.91;

const AXLES: readonly Axle[] = [
  { halfTrack: 0.53, z: -0.34, radius: 0.24, width: 0.22 },
  { halfTrack: 0.53, z: -1.76, radius: 0.24, width: 0.22 },
];
/** White ten-spoke rims, with thinner spokes than the other cars. */
const RIMS = { size: 0.76, spokes: 10, color: 0xf2f2f0, spokeWidth: 0.13 };
/** Round wheel openings just bigger than the tyres. */
const ARCHES: readonly WheelArch[] = [
  { z: -0.34, y: 0.24, radius: 0.25 },
  { z: -1.76, y: 0.24, radius: 0.25 },
];

const INDICATOR_COLOR = 0xffa23a;
/** How far the face of the nose leans back from upright, radians. */
const NOSE_LEAN = 0.4;

export function createCivicModel(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);
  const indicator = flatMaterial(INDICATOR_COLOR);

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.glass, GLASS);
  addLoft(root, m.body, D_PILLARS);
  addLoft(root, m.glass, HATCH_GLASS);
  addLoft(root, m.body, ROOF);

  // Nose: mesh grille with the red badge, between swept-back headlights.
  const grille = addBox(root, m.black, [0.3, 0.07, 0.02], [0, 0.345, 0.222]);
  grille.rotation.x = -NOSE_LEAN;
  const badge = addBox(root, m.taillight, [0.05, 0.03, 0.02], [0, 0.39, 0.207]);
  badge.rotation.x = -NOSE_LEAN;
  for (const side of [-1, 1]) {
    // Each headlight is a dark surround with a clear lens on it, angled back
    // along the corner of the nose, and a round projector lamp inside.
    const surround = addBox(root, m.black, [0.26, 0.1, 0.02], [side * 0.42, 0.352, 0.214]);
    surround.rotation.set(-NOSE_LEAN, side * 0.3, 0, 'YXZ');
    const lens = addBox(root, m.glass, [0.24, 0.08, 0.02], [side * 0.42, 0.356, 0.222]);
    lens.rotation.copy(surround.rotation);
    lens.castShadow = false;
    const lamp = addMesh(
      root,
      new THREE.CylinderGeometry(0.034, 0.034, 0.02, 12).rotateX(Math.PI / 2 - NOSE_LEAN),
      m.headlight,
      side * 0.38,
      0.357,
      0.251,
    );
    lamp.castShadow = false;

    // Bumper: small corner intakes either side of the big one.
    addBox(root, m.black, [0.1, 0.05, 0.02], [side * 0.42, 0.19, 0.245]);

    // Sides: amber marker, rub strip, door handle, mirror, B-pillar, accent skirt.
    addBox(root, indicator, [0.02, 0.03, 0.06], [side * (HALF_WIDTH + 0.002), 0.43, -0.7]);
    addBox(root, m.black, [0.02, 0.035, 0.9], [side * (HALF_WIDTH + 0.006), 0.34, -1.04]);
    addBox(root, m.black, [0.02, 0.02, 0.08], [side * (HALF_WIDTH + 0.004), 0.5, -1.3]);
    const mirror = addBox(root, m.black, [0.08, 0.06, 0.1], [side * 0.66, 0.6, -0.6]);
    mirror.rotation.y = side * -0.3;
    const pillar = addBox(root, m.black, [0.02, 0.3, 0.05], [side * 0.587, 0.73, -1.42]);
    pillar.rotation.z = side * 0.22;
    addBox(root, m.accent, [0.025, 0.035, 0.92], [side * (HALF_WIDTH - 0.03), 0.125, -1.02]);

    // Rear: tall taillights on the corners.
    addBox(root, m.taillight, [0.17, 0.13, 0.03], [side * 0.42, 0.5, -2.115]).castShadow = false;
  }
  addBox(root, m.black, [0.46, 0.07, 0.02], [0, 0.19, 0.246]); // main intake
  addBox(root, m.accent, [1.08, 0.03, 0.06], [0, 0.125, 0.22]); // accent front lip
  addBox(root, m.black, [0.3, 0.1, 0.02], [0, 0.34, -2.125]); // plate
  addBox(root, m.black, [1.1, 0.06, 0.04], [0, 0.17, -2.11]); // rear bumper strip

  // Small spoiler over the hatch glass, on the end of the roof.
  const spoiler = addBox(root, m.body, [0.96, 0.03, 0.1], [0, 0.888, -1.86]);
  spoiler.rotation.x = 0.12;

  const tip = addMesh(
    root,
    new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8).rotateX(Math.PI / 2),
    m.chrome,
    0.36,
    0.14,
    -2.14,
  );
  tip.castShadow = false;

  addRoundel(root, paint.number, paint.accent, 0.2, ROOF_TOP + 0.004, -1.42);
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -0.95 };
}
