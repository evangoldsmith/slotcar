// Mazda MX-5 Miata (NA): a small, soft, rounded roadster. A low oval mouth,
// pop-up headlights standing up on the hood, a black soft top over a small
// glasshouse, a short rounded deck and a wide band of taillights. Silver eight-spoke rims in round wheel openings.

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

/** A rounded body cross-section: half-width, shoulder height and top height. */
function section(z: number, halfWidth: number, shoulder: number, top: number): LoftSection {
  return {
    z,
    outline: [
      [halfWidth - 0.04, 0.11],
      [halfWidth, 0.18],
      [halfWidth, Math.min(0.3, shoulder - 0.05)],
      [halfWidth - 0.03, shoulder],
      [halfWidth - 0.15, shoulder + (top - shoulder) * 0.7],
      [halfWidth - 0.32, top - 0.004],
      [0, top],
    ],
  };
}

const HALF_WIDTH = 0.6;

/** Lower body, nose to tail: a soft rounded nose, a flat hood, a low beltline and a rounded tail. */
const BODY: readonly LoftSection[] = [
  section(0.24, HALF_WIDTH - 0.1, 0.24, 0.26), // mouth
  section(0.18, HALF_WIDTH - 0.04, 0.34, 0.35),
  section(0.0, HALF_WIDTH - 0.01, 0.41, 0.41),
  section(-0.36, HALF_WIDTH, 0.47, 0.45),
  section(-0.78, HALF_WIDTH, 0.48, 0.47), // cowl
  section(-1.35, HALF_WIDTH, 0.5, 0.49),
  section(-1.8, HALF_WIDTH, 0.52, 0.52),
  section(-2.0, HALF_WIDTH - 0.02, 0.52, 0.52),
  section(-2.09, HALF_WIDTH - 0.06, 0.48, 0.49),
  section(-2.13, HALF_WIDTH - 0.11, 0.38, 0.4), // tail
];

/** Glasshouse: windshield from just behind the front wheels, then the door glass back to the soft top. */
const GLASS: readonly LoftSection[] = [
  {
    z: -0.58,
    outline: [
      [0.55, 0.465],
      [0.53, 0.468],
      [0.42, 0.47],
      [0, 0.47],
    ],
  },
  {
    z: -0.92,
    outline: [
      [0.56, 0.49],
      [0.52, 0.635],
      [0.44, 0.73],
      [0, 0.745],
    ],
  },
  {
    z: -1.45,
    outline: [
      [0.56, 0.505],
      [0.52, 0.64],
      [0.44, 0.73],
      [0, 0.745],
    ],
  },
];
/** Soft top: the roof panel over the glass. */
const TOP: readonly LoftSection[] = [
  {
    z: -0.9,
    outline: [
      [0.44, 0.725],
      [0.44, 0.745],
      [0, 0.765],
    ],
  },
  {
    z: -1.47,
    outline: [
      [0.44, 0.725],
      [0.44, 0.745],
      [0, 0.76],
    ],
  },
];
/** Soft top: the back, sloping down to the rear deck. */
const TOP_BACK: readonly LoftSection[] = [
  {
    z: -1.45,
    outline: [
      [0.57, 0.505],
      [0.53, 0.645],
      [0.45, 0.735],
      [0, 0.75],
    ],
  },
  {
    z: -1.8,
    outline: [
      [0.58, 0.525],
      [0.56, 0.53],
      [0.44, 0.535],
      [0, 0.537],
    ],
  },
];
/** Small rear window in the back of the soft top. */
const REAR_WINDOW: readonly LoftSection[] = [
  {
    z: -1.5,
    outline: [
      [0.38, 0.716],
      [0, 0.728],
    ],
  },
  {
    z: -1.74,
    outline: [
      [0.4, 0.583],
      [0, 0.585],
    ],
  },
];

const AXLES: readonly Axle[] = [
  { halfTrack: 0.49, z: -0.36, radius: 0.22, width: 0.2 },
  { halfTrack: 0.49, z: -1.8, radius: 0.22, width: 0.2 },
];
const RIMS = { size: 0.74, spokes: 8, spokeWidth: 0.16 };
const ARCHES: readonly WheelArch[] = [
  { z: -0.36, y: 0.22, radius: 0.23 },
  { z: -1.8, y: 0.22, radius: 0.23 },
];

/** Height of the rear deck. */
const DECK = 0.52;

export function createMiataModel(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.glass, GLASS);
  addLoft(root, m.black, TOP);
  addLoft(root, m.black, TOP_BACK);
  addLoft(root, m.glass, REAR_WINDOW);

  // Mouth: a low wide oval intake, and the number plate recess above it.
  const mouth = addMesh(
    root,
    new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16).rotateX(Math.PI / 2).scale(1.6, 0.3, 1),
    m.black,
    0,
    0.2,
    0.235,
  );
  mouth.castShadow = false;

  for (const side of [-1, 1]) {
    // Pop-up headlight, raised: a body-colored box standing on the hood with a
    // round lamp on its front face.
    addBox(root, m.body, [0.16, 0.09, 0.12], [side * 0.36, 0.43, 0.02]);
    addBox(root, m.black, [0.13, 0.07, 0.02], [side * 0.36, 0.43, 0.085]);
    const lamp = addMesh(
      root,
      new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10).rotateX(Math.PI / 2),
      m.headlight,
      side * 0.36,
      0.43,
      0.095,
    );
    lamp.castShadow = false;
    // Small turn signals at the corners of the nose.
    addBox(root, m.headlight, [0.09, 0.025, 0.02], [side * 0.36, 0.3, 0.205]).castShadow = false;

    // Door handle, mirror, accent sill stripe.
    addBox(root, m.black, [0.02, 0.02, 0.07], [side * (HALF_WIDTH + 0.004), 0.43, -1.3]);
    const mirror = addBox(root, m.black, [0.08, 0.05, 0.09], [side * 0.6, 0.52, -0.72]);
    mirror.rotation.y = side * -0.3;
    addBox(root, m.accent, [0.02, 0.03, 0.96], [side * (HALF_WIDTH - 0.03), 0.12, -1.08]);

    // Rear: a wide band of taillights across each corner.
    addBox(root, m.taillight, [0.26, 0.07, 0.03], [side * 0.34, 0.45, -2.11]).castShadow = false;
  }

  addBox(root, m.black, [0.3, 0.08, 0.02], [0, 0.3, -2.135]); // plate
  const tip = addMesh(
    root,
    new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8).rotateX(Math.PI / 2),
    m.chrome,
    -0.32,
    0.12,
    -2.14,
  );
  tip.castShadow = false;

  addRoundel(root, paint.number, paint.accent, 0.16, DECK + 0.006, -1.92);
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -0.95 };
}
