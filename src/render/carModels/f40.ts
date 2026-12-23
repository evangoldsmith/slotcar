// Ferrari F40: a low, wide, wedge-shaped supercar. A shallow nose with small
// lamps and a black intake, a short sloped windshield and a small cabin, then
// a long louvered engine cover running back to a full-width wing that grows
// out of the rear wings. Two pairs of round taillights. Silver five-spoke rims
// in round wheel openings.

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

/** A low, flat body cross-section: half-width, shoulder height and top height. */
function section(z: number, halfWidth: number, shoulder: number, top: number): LoftSection {
  return {
    z,
    outline: [
      [halfWidth - 0.04, 0.1],
      [halfWidth, 0.15],
      [halfWidth, Math.min(0.28, shoulder - 0.04)],
      [halfWidth - 0.03, shoulder],
      [halfWidth - 0.18, shoulder + (top - shoulder) * 0.8],
      [halfWidth - 0.34, top - 0.003],
      [0, top],
    ],
  };
}

const HALF_WIDTH = 0.68;

/** Lower body, nose to tail: a sharp low nose rising to the cowl, high rear wings and a cut-off tail. */
const BODY: readonly LoftSection[] = [
  section(0.3, HALF_WIDTH - 0.14, 0.21, 0.22), // nose
  section(0.22, HALF_WIDTH - 0.06, 0.28, 0.29),
  section(0.0, HALF_WIDTH - 0.02, 0.36, 0.35),
  section(-0.4, HALF_WIDTH, 0.47, 0.45),
  section(-0.82, HALF_WIDTH, 0.47, 0.46), // cowl
  section(-1.3, HALF_WIDTH, 0.49, 0.48),
  section(-1.82, HALF_WIDTH, 0.53, 0.52),
  section(-2.16, HALF_WIDTH - 0.01, 0.53, 0.52),
  section(-2.25, HALF_WIDTH - 0.05, 0.44, 0.45), // tail
];

/** Glasshouse: a windshield from just behind the front wheels, and side glass ending at the engine cover. */
const GLASS: readonly LoftSection[] = [
  {
    z: -0.64,
    outline: [
      [0.6, 0.465],
      [0.58, 0.468],
      [0.44, 0.47],
      [0, 0.47],
    ],
  },
  {
    z: -1.06,
    outline: [
      [0.6, 0.49],
      [0.55, 0.66],
      [0.44, 0.775],
      [0, 0.79],
    ],
  },
  {
    z: -1.45,
    outline: [
      [0.6, 0.5],
      [0.55, 0.66],
      [0.44, 0.77],
      [0, 0.785],
    ],
  },
];
/** Roof panel over the small cabin. */
const ROOF: readonly LoftSection[] = [
  {
    z: -1.04,
    outline: [
      [0.43, 0.765],
      [0.43, 0.785],
      [0, 0.8],
    ],
  },
  {
    z: -1.47,
    outline: [
      [0.43, 0.76],
      [0.43, 0.78],
      [0, 0.795],
    ],
  },
];
const ROOF_TOP = 0.8;
/** Engine cover: from the back of the roof down to the top of the tail. */
const ENGINE_COVER: readonly LoftSection[] = [
  {
    z: -1.45,
    outline: [
      [0.62, 0.5],
      [0.56, 0.66],
      [0.45, 0.77],
      [0, 0.785],
    ],
  },
  {
    z: -2.14,
    outline: [
      [0.62, 0.525],
      [0.6, 0.545],
      [0.45, 0.56],
      [0, 0.565],
    ],
  },
];
/** How steeply the engine cover drops toward the tail, radians. */
const COVER_SLOPE = Math.atan2(0.785 - 0.565, 2.14 - 1.45);

const AXLES: readonly Axle[] = [
  { halfTrack: 0.56, z: -0.4, radius: 0.22, width: 0.22 },
  { halfTrack: 0.55, z: -1.82, radius: 0.24, width: 0.26 },
];
const RIMS = { size: 0.78, spokes: 5, spokeWidth: 0.24 };
const ARCHES: readonly WheelArch[] = [
  { z: -0.4, y: 0.22, radius: 0.23 },
  { z: -1.82, y: 0.24, radius: 0.25 },
];

export function createF40Model(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.glass, GLASS);
  addLoft(root, m.body, ROOF);
  addLoft(root, m.body, ENGINE_COVER);

  // Louvers across the engine cover.
  for (let i = 0; i < 5; i++) {
    const t = 0.18 + i * 0.15;
    const z = -1.45 - t * (2.14 - 1.45);
    const y = 0.785 - t * (0.785 - 0.565) + 0.006;
    const slat = addBox(root, m.black, [0.6, 0.012, 0.05], [0, y, z]);
    slat.rotation.x = COVER_SLOPE;
  }

  // Nose: a wide black intake low down, with the lamps in the corners.
  addBox(root, m.black, [0.56, 0.06, 0.03], [0, 0.15, 0.305]);
  for (const side of [-1, 1]) {
    const lamps = addBox(root, m.black, [0.2, 0.138, 0.0195], [side * 0.38, 0.26, 0.245]);
    lamps.rotation.set(-0.9, side * -0.012, 0, 'YXZ');
    const lens = addBox(root, m.headlight, [0.1788, 0.03, 0.02], [side * 0.385, 0.24, 0.277]);
    lens.rotation.set(-0.9, side * 0.075, 0, 'YXZ');
    lens.castShadow = false;
    // Small hood ducts.
    addBox(root, m.black, [0.1, 0.012, 0.12], [side * 0.14, 0.39, -0.3]);

    // Sides: NACA duct on the door, intake ahead of the rear wheel, mirror,
    // accent side skirt.
    const naca = addBox(
      root,
      m.black,
      [0.02, 0.04, 0.16],
      [side * (HALF_WIDTH - 0.008), 0.39, -1.2],
    );
    naca.rotation.x = 0.1;
    addBox(root, m.black, [0.02, 0.1, 0.12], [side * (HALF_WIDTH + 0.002), 0.4, -1.5]);
    const mirror = addBox(root, m.body, [0.08, 0.05, 0.1], [side * 0.62, 0.495, -0.76]);
    mirror.rotation.y = side * -0.3;
    addBox(root, m.accent, [0.03, 0.04, 0.96], [side * (HALF_WIDTH + 0.004), 0.12, -1.11]);

    // Wing endplate: rising out of the rear wing to carry the blade.
    addBox(root, m.body, [0.04, 0.16, 0.26], [side * 0.645, 0.6, -2.1]);

    // Tail: two pairs of round taillights.
    for (const x of [0.3, 0.48]) {
      const lamp = addMesh(
        root,
        new THREE.CylinderGeometry(0.055, 0.055, 0.03, 14).rotateX(Math.PI / 2),
        m.taillight,
        side * x,
        0.4,
        -2.255,
      );
      lamp.castShadow = false;
    }
  }
  // Full-width wing.
  const wing = addBox(root, m.body, [1.32, 0.035, 0.24], [0, 0.69, -2.12]);
  wing.rotation.x = 0.06;
  addBox(root, m.black, [1.1, 0.12, 0.03], [0, 0.22, -2.255]); // black rear grille
  const tip = addMesh(
    root,
    new THREE.CylinderGeometry(0.04, 0.04, 0.1, 10).rotateX(Math.PI / 2),
    m.chrome,
    0,
    0.2,
    -2.28,
  );
  tip.castShadow = false;

  addRoundel(root, paint.number, paint.accent, 0.17, ROOF_TOP + 0.004, -1.33);
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -1.0 };
}
