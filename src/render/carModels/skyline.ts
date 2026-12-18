// Nissan Skyline GT-R (R34): a square-shouldered, muscular coupe. Angular
// headlights either side of a wide black grille, a deep front bumper with big
// intakes and a vent on the hood. The glasshouse runs into a fast rear window
// over a short trunk with a tall wing, and the tail carries the four round
// taillights. Dark ten-spoke rims in round wheel openings.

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
  type WheelArch,
} from './parts';

/** A boxy body cross-section: half-width, shoulder height and top height. */
function section(z: number, halfWidth: number, shoulder: number, top: number): LoftSection {
  return {
    z,
    outline: [
      [halfWidth - 0.03, 0.12],
      [halfWidth, 0.18],
      [halfWidth, Math.min(0.36, shoulder - 0.05)],
      [halfWidth - 0.02, shoulder],
      [halfWidth - 0.2, top - 0.005],
      [0, top],
    ],
  };
}

const HALF_WIDTH = 0.66;

/** Lower body, nose to tail: a deep blunt nose, a long flat hood and a high square tail. */
const BODY: readonly LoftSection[] = [
  section(0.28, HALF_WIDTH - 0.05, 0.3, 0.31), // bumper face
  section(0.22, HALF_WIDTH - 0.02, 0.45, 0.45), // over the headlights
  section(0.0, HALF_WIDTH, 0.5, 0.49),
  section(-0.34, HALF_WIDTH, 0.55, 0.53),
  section(-0.62, HALF_WIDTH, 0.56, 0.56), // cowl
  section(-1.2, HALF_WIDTH, 0.58, 0.58),
  section(-1.78, HALF_WIDTH, 0.61, 0.6),
  section(-1.94, HALF_WIDTH, 0.62, 0.62), // trunk
  section(-2.18, HALF_WIDTH - 0.01, 0.62, 0.62),
  section(-2.22, HALF_WIDTH - 0.04, 0.5, 0.52), // tail
];

/** Glasshouse: windshield from the cowl, then the side glass to the C-pillars. */
const GLASS: readonly LoftSection[] = [
  {
    z: -0.62,
    outline: [
      [0.62, 0.555],
      [0.6, 0.56],
      [0.46, 0.563],
      [0, 0.565],
    ],
  },
  {
    z: -1.04,
    outline: [
      [0.62, 0.575],
      [0.58, 0.77],
      [0.5, 0.9],
      [0, 0.915],
    ],
  },
  {
    z: -1.5,
    outline: [
      [0.62, 0.59],
      [0.58, 0.77],
      [0.5, 0.895],
      [0, 0.91],
    ],
  },
];
/** Body-colored C-pillars sloping down to the trunk. */
const C_PILLARS: readonly LoftSection[] = [
  {
    z: -1.5,
    outline: [
      [0.63, 0.59],
      [0.59, 0.77],
      [0.51, 0.895],
      [0, 0.91],
    ],
  },
  {
    z: -1.92,
    outline: [
      [0.65, 0.615],
      [0.62, 0.62],
      [0.48, 0.625],
      [0, 0.627],
    ],
  },
];
/** Rear window on the C-pillars' slope. */
const REAR_WINDOW: readonly LoftSection[] = [
  {
    z: -1.53,
    outline: [
      [0.43, 0.887],
      [0, 0.9],
    ],
  },
  {
    z: -1.88,
    outline: [
      [0.46, 0.664],
      [0, 0.667],
    ],
  },
];
/** Roof panel. */
const ROOF: readonly LoftSection[] = [
  {
    z: -1.02,
    outline: [
      [0.49, 0.89],
      [0.49, 0.91],
      [0, 0.93],
    ],
  },
  {
    z: -1.52,
    outline: [
      [0.49, 0.885],
      [0.49, 0.905],
      [0, 0.925],
    ],
  },
];
const ROOF_TOP = 0.93;

const AXLES: readonly Axle[] = [
  { halfTrack: 0.54, z: -0.34, radius: 0.25, width: 0.24 },
  { halfTrack: 0.54, z: -1.78, radius: 0.25, width: 0.25 },
];
const RIMS = { size: 0.78, spokes: 10, color: 0x4a4e57, spokeWidth: 0.14 };
const ARCHES: readonly WheelArch[] = [
  { z: -0.34, y: 0.25, radius: 0.26 },
  { z: -1.78, y: 0.25, radius: 0.26 },
];

export function createSkylineModel(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.glass, GLASS);
  addLoft(root, m.body, C_PILLARS);
  addLoft(root, m.glass, REAR_WINDOW);
  addLoft(root, m.body, ROOF);

  // Front: wide black grille between angular headlights, and a deep bumper
  // with a big central intake.
  const grille = addBox(root, m.black, [0.42, 0.07, 0.03], [0, 0.405, 0.255]);
  grille.rotation.x = -0.5;
  for (const side of [-1, 1]) {
    const surround = addBox(root, m.black, [0.26, 0.09, 0.03], [side * 0.43, 0.405, 0.25]);
    surround.rotation.set(-0.5, side * 0.12, 0, 'YXZ');
    const lens = addBox(root, m.headlight, [0.22, 0.055, 0.02], [side * 0.43, 0.405, 0.262]);
    lens.rotation.copy(surround.rotation);
    lens.castShadow = false;
    // Side intakes in the bumper.
    addBox(root, m.black, [0.14, 0.08, 0.02], [side * 0.44, 0.2, 0.29]);
    // Hood vent.
    addBox(root, m.black, [0.14, 0.015, 0.1], [side * 0.1, 0.5, -0.12]);

    // Sides: mirror, door handle, accent side skirt.
    const mirror = addBox(root, m.body, [0.09, 0.06, 0.11], [side * 0.68, 0.64, -0.72]);
    mirror.rotation.y = side * -0.3;
    addBox(root, m.black, [0.02, 0.02, 0.08], [side * (HALF_WIDTH + 0.004), 0.5, -1.24]);
    addBox(root, m.accent, [0.03, 0.05, 1.0], [side * (HALF_WIDTH + 0.005), 0.13, -1.06]);

    // Tail: the four round taillights.
    for (const x of [0.24, 0.46]) {
      const outer = addMesh(
        root,
        new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16).rotateX(Math.PI / 2),
        m.black,
        side * x,
        0.53,
        -2.215,
      );
      outer.castShadow = false;
      const lamp = addMesh(
        root,
        new THREE.CylinderGeometry(0.058, 0.058, 0.03, 16).rotateX(Math.PI / 2),
        m.taillight,
        side * x,
        0.53,
        -2.225,
      );
      lamp.castShadow = false;
    }

    // Wing upright on the trunk.
    addBox(root, m.body, [0.04, 0.16, 0.08], [side * 0.5, 0.7, -2.06]);
  }
  addBox(root, m.black, [0.5, 0.1, 0.03], [0, 0.2, 0.29]); // main intake
  addBox(root, m.accent, [1.2, 0.03, 0.08], [0, 0.125, 0.26]); // accent front splitter
  addBox(root, m.black, [0.32, 0.1, 0.02], [0, 0.36, -2.235]); // plate
  // Wing: a wide blade on the two uprights.
  const wing = addBox(root, m.body, [1.24, 0.035, 0.2], [0, 0.79, -2.08]);
  wing.rotation.x = 0.08;

  for (const side of [-1, 1]) {
    const tip = addMesh(
      root,
      new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10).rotateX(Math.PI / 2),
      m.chrome,
      side * 0.4,
      0.14,
      -2.24,
    );
    tip.castShadow = false;
  }

  addRoundel(root, paint.number, paint.accent, 0.2, ROOF_TOP + 0.004, -1.27);
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -0.97 };
}
