// Ford Mustang fastback (1967): a long hood, a short deck and a sloping
// fastback roof ending in a ducktail. A wide black grille with round
// headlights in its ends, chrome bumpers, a scoop ahead of each rear wheel and
// twin accent stripes over the hood, roof and tail. Three-bar taillights.
// Ten-spoke rims in round wheel openings.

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

/** A muscular body cross-section: half-width, shoulder height and top height. */
function section(z: number, halfWidth: number, shoulder: number, top: number): LoftSection {
  return {
    z,
    outline: [
      [halfWidth - 0.04, 0.1],
      [halfWidth, 0.16],
      [halfWidth, shoulder - 0.05],
      [halfWidth - 0.02, shoulder],
      [halfWidth - 0.12, shoulder + (top - shoulder) * 0.75],
      [halfWidth - 0.3, top - 0.003],
      [0, top],
    ],
  };
}

const HALF_WIDTH = 0.62;

/** Lower body, nose to tail: a tall square nose, a long flat hood and a short deck. */
const BODY: readonly LoftSection[] = [
  section(0.22, HALF_WIDTH - 0.06, 0.34, 0.34), // nose
  section(0.17, HALF_WIDTH - 0.02, 0.4, 0.4),
  section(-0.05, HALF_WIDTH, 0.43, 0.43),
  section(-0.42, HALF_WIDTH, 0.45, 0.45),
  section(-0.95, HALF_WIDTH, 0.46, 0.46), // cowl
  section(-1.6, HALF_WIDTH, 0.48, 0.47),
  section(-1.95, HALF_WIDTH, 0.49, 0.48),
  section(-2.28, HALF_WIDTH - 0.01, 0.5, 0.5),
  section(-2.34, HALF_WIDTH - 0.03, 0.46, 0.47), // tail
];

/** Glasshouse: windshield and door glass back to the fastback. */
const GLASS: readonly LoftSection[] = [
  {
    z: -0.62,
    outline: [
      [0.58, 0.453],
      [0.56, 0.456],
      [0.45, 0.458],
      [0, 0.458],
    ],
  },
  {
    z: -1.0,
    outline: [
      [0.59, 0.475],
      [0.54, 0.64],
      [0.45, 0.75],
      [0, 0.76],
    ],
  },
  {
    z: -1.42,
    outline: [
      [0.59, 0.48],
      [0.54, 0.64],
      [0.45, 0.75],
      [0, 0.76],
    ],
  },
];
const ROOF: readonly LoftSection[] = [
  {
    z: -0.98,
    outline: [
      [0.45, 0.745],
      [0.45, 0.765],
      [0, 0.778],
    ],
  },
  {
    z: -1.44,
    outline: [
      [0.45, 0.745],
      [0.45, 0.765],
      [0, 0.776],
    ],
  },
];
/** The fastback: one long slope from the roof to the ducktail. */
const FASTBACK_TOP = 0.77;
const FASTBACK_END = 0.517;
const FASTBACK: readonly LoftSection[] = [
  {
    z: -1.4,
    outline: [
      [0.6, 0.48],
      [0.55, 0.645],
      [0.46, 0.755],
      [0, FASTBACK_TOP],
    ],
  },
  {
    z: -2.28,
    outline: [
      [0.61, 0.5],
      [0.59, 0.508],
      [0.46, 0.513],
      [0, FASTBACK_END],
    ],
  },
];
const fastbackY = (z: number) => FASTBACK_TOP + ((z + 1.4) / 0.88) * (FASTBACK_TOP - FASTBACK_END);
const REAR_WINDOW: readonly LoftSection[] = [
  {
    z: -1.5,
    outline: [
      [0.34, fastbackY(-1.5) + 0.002],
      [0, fastbackY(-1.5) + 0.006],
    ],
  },
  {
    z: -2.02,
    outline: [
      [0.36, fastbackY(-2.02) + 0.002],
      [0, fastbackY(-2.02) + 0.006],
    ],
  },
];

const AXLES: readonly Axle[] = [
  { halfTrack: 0.51, z: -0.42, radius: 0.22, width: 0.21 },
  { halfTrack: 0.51, z: -1.92, radius: 0.23, width: 0.23 },
];
const RIMS = { size: 0.72, spokes: 10, spokeWidth: 0.11 };
const ARCHES: readonly WheelArch[] = [
  { z: -0.42, y: 0.22, radius: 0.235 },
  { z: -1.92, y: 0.23, radius: 0.245 },
];

/** Twin stripes: x of each stripe's center and its width. */
const STRIPE_X = 0.1;
const STRIPE_WIDTH = 0.1;

/** A flat strip lying along the line from (z1, y1) to (z2, y2), on both stripes. */
function stripe(
  root: THREE.Group,
  material: THREE.Material,
  [z1, y1]: readonly [number, number],
  [z2, y2]: readonly [number, number],
): void {
  const length = Math.hypot(z2 - z1, y2 - y1);
  for (const side of [-1, 1]) {
    const strip = addBox(
      root,
      material,
      [STRIPE_WIDTH, 0.006, length + 0.01],
      [side * STRIPE_X, (y1 + y2) / 2 + 0.004, (z1 + z2) / 2],
    );
    strip.rotation.x = Math.atan2(y2 - y1, z1 - z2);
    strip.castShadow = false;
  }
}

export function createMustangModel(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.glass, GLASS);
  addLoft(root, m.body, ROOF);
  addLoft(root, m.body, FASTBACK);
  addLoft(root, m.glass, REAR_WINDOW);

  // Stripes over the hood, roof and ducktail.
  const hood: [number, number][] = [
    [0.22, 0.34],
    [0.17, 0.4],
    [-0.05, 0.43],
    [-0.42, 0.45],
    [-0.62, 0.455],
  ];
  for (let i = 0; i + 1 < hood.length; i++) stripe(root, m.accent, hood[i], hood[i + 1]);
  stripe(root, m.accent, [-0.98, 0.778], [-1.44, 0.776]);
  stripe(root, m.accent, [-2.08, fastbackY(-2.08)], [-2.28, FASTBACK_END]);

  // Nose: a wide black grille with round headlights in its ends, and a chrome bumper.
  addBox(root, m.black, [0.98, 0.15, 0.03], [0, 0.27, 0.22]);
  addBox(root, m.chrome, [0.16, 0.06, 0.02], [0, 0.27, 0.238]); // emblem
  addBox(root, m.chrome, [1.18, 0.05, 0.06], [0, 0.16, 0.22]);
  for (const side of [-1, 1]) {
    const lamp = addMesh(
      root,
      new THREE.CylinderGeometry(0.06, 0.06, 0.03, 14).rotateX(Math.PI / 2),
      m.headlight,
      side * 0.4,
      0.28,
      0.23,
    );
    lamp.castShadow = false;
    const ring = addMesh(
      root,
      new THREE.TorusGeometry(0.065, 0.012, 4, 14),
      m.chrome,
      side * 0.4,
      0.28,
      0.238,
    );
    ring.castShadow = false;

    // Sides: a scoop ahead of the rear wheel, louvers on the fastback, mirror,
    // accent rocker stripe and handle.
    addBox(root, m.black, [0.02, 0.07, 0.14], [side * (HALF_WIDTH + 0.003), 0.36, -1.62]);
    for (const [i, x] of [0.57, 0.58, 0.595].entries()) {
      addBox(root, m.black, [0.01, 0.012, 0.12], [side * x, 0.6 - i * 0.04, -1.55 + i * 0.03]);
    }
    const mirror = addBox(root, m.chrome, [0.07, 0.05, 0.08], [side * 0.59, 0.49, -0.68]);
    mirror.rotation.y = side * -0.3;
    addBox(root, m.accent, [0.02, 0.035, 1.2], [side * (HALF_WIDTH + 0.003), 0.13, -1.17]);
    addBox(root, m.chrome, [0.02, 0.02, 0.07], [side * (HALF_WIDTH + 0.004), 0.42, -1.22]);

    // Rear: three-bar taillights in a black panel.
    addBox(root, m.black, [0.36, 0.11, 0.02], [side * 0.34, 0.4, -2.34]);
    for (let i = 0; i < 3; i++) {
      addBox(
        root,
        m.taillight,
        [0.08, 0.08, 0.02],
        [side * (0.22 + i * 0.12), 0.4, -2.348],
      ).castShadow = false;
    }
  }
  // Ducktail lip, rear bumper and fuel cap.
  const lip = addBox(root, m.body, [1.16, 0.03, 0.08], [0, 0.52, -2.3]);
  lip.rotation.x = -0.2;
  addBox(root, m.chrome, [1.16, 0.05, 0.06], [0, 0.18, -2.34]);
  const cap = addMesh(
    root,
    new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12).rotateX(Math.PI / 2),
    m.chrome,
    0,
    0.4,
    -2.35,
  );
  cap.castShadow = false;

  addRoundel(root, paint.number, paint.body, 0.15, 0.778 + 0.012, -1.21);
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -1.02 };
}
