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
import { addSoftLoft, disc, drape, paneOf, sideOf, strip, topOf, type Pair } from './surfaces';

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

/** The body's lines curve between sections, with its sharpest edges rounded off. */
const SOFT = { smooth: true, round: 1 };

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
  const shade = new THREE.MeshPhongMaterial({
    color: new THREE.Color(paint.body).multiplyScalar(0.5),
    shininess: 30,
  });
  const steel = new THREE.MeshPhongMaterial({ color: 0x7d828c, shininess: 60 });
  const caliper = new THREE.MeshPhongMaterial({ color: 0xd62828, shininess: 60 });
  const indicator = flatMaterial(INDICATOR_COLOR);

  addSoftLoft(root, m.body, BODY, { ...SOFT, arches: ARCHES });
  addSoftLoft(root, m.body, GLASS);
  addLoft(root, m.body, D_PILLARS);
  addLoft(root, m.glass, HATCH_GLASS);
  addLoft(root, m.body, ROOF);

  // Windows: panes set into the body-colored cabin, each on a slightly larger seal.
  const cabin = paneOf(GLASS);
  const windshield = (inset: number): [Pair[], Pair[]] => {
    const across = [2.05, 2.3, 2.65, 3, 3.35, 3.7, 3.95].map((p) => 3 + (p - 3) * (1 - inset));
    return [across.map((p): Pair => [0.05 + inset, p]), across.map((p): Pair => [0.95 - inset, p])];
  };
  drape(root, m.black, 1, cabin, windshield(0), 0.004); // Windshield seal
  drape(root, m.glass, 1, cabin, windshield(0.03), 0.009); // Windshield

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
    const mirror = addBox(root, m.black, [0.08, 0.06, 0.1], [side * 0.645, 0.585, -0.6]);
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

  // Finer detail: panel seams, glass, lamps, grilles and trim.
  const [bodyTop, bodySide] = [topOf(BODY, SOFT), sideOf(BODY, SOFT)];
  for (const side of [-1, 1]) {
    // Side glass on its seals.
    drape(
      root,
      m.black,
      side,
      cabin,
      [
        [
          [0.247, 0.23],
          [0.59, 0.13],
          [1.006, 0.09],
          [1.557, 0.09],
        ],
        [
          [0.247, 1.22],
          [0.59, 1.77],
          [0.985, 1.87],
          [1.557, 1.87],
        ],
      ],
      0.004,
    ); // Door window seal
    drape(
      root,
      m.glass,
      side,
      cabin,
      [
        [
          [0.27, 0.3],
          [0.6, 0.2],
          [1, 0.16],
          [1.53, 0.16],
        ],
        [
          [0.27, 1.15],
          [0.6, 1.7],
          [0.98, 1.8],
          [1.53, 1.8],
        ],
      ],
      0.009,
    ); // Door window
    drape(
      root,
      m.black,
      side,
      cabin,
      [
        [
          [1.604, 0.09],
          [1.926, 0.11],
        ],
        [
          [1.604, 1.87],
          [1.906, 1.85],
        ],
      ],
      0.004,
    ); // Rear side window seal
    drape(
      root,
      m.glass,
      side,
      cabin,
      [
        [
          [1.61, 0.16],
          [1.92, 0.18],
        ],
        [
          [1.61, 1.8],
          [1.9, 1.78],
        ],
      ],
      0.009,
    ); // Rear side window
    for (const path of [
      [
        [0.47, 0.13],
        [0.5, 0],
        [0.505, -0.25],
        [0.48, -0.43],
      ],
    ] as Pair[][]) {
      drape(root, shade, side, bodyTop, strip(path, 0.008), 0.002); // Hood seam
    }
    for (const path of [
      [
        [-0.67, 0.16],
        [-0.67, 0.42],
        [-0.65, 0.475],
      ],
      [
        [-1.46, 0.16],
        [-1.46, 0.4],
        [-1.49, 0.48],
        [-1.5, 0.515],
      ],
      [
        [-0.67, 0.16],
        [-1.46, 0.16],
      ],
    ] as Pair[][]) {
      drape(root, shade, side, bodySide, strip(path, 0.008), 0.004); // Door seam
    }
    // Headlight: chrome ring round the projector and an amber lamp at the outer end.
    const ring = addMesh(
      root,
      new THREE.TorusGeometry(0.037, 0.006, 6, 16),
      m.chrome,
      side * 0.38,
      0.361,
      0.26,
    ); // Projector ring
    ring.rotation.x = -NOSE_LEAN;
    ring.castShadow = false;
    const turn = addBox(root, indicator, [0.05, 0.066, 0.02], [side * 0.506, 0.358, 0.2]); // Turn signal
    turn.rotation.set(-NOSE_LEAN, side * 0.3, 0, 'YXZ');
    turn.castShadow = false;
    addMesh(
      root,
      new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12).rotateX(Math.PI / 2),
      m.headlight,
      side * 0.42,
      0.19,
      0.254,
    ).castShadow = false; // Fog lamp

    // Tail: amber and clear sections in the taillights, and a reflector in the bumper.
    addBox(root, indicator, [0.17, 0.036, 0.032], [side * 0.42, 0.468, -2.1165]).castShadow = false; // Rear turn signal
    addBox(root, m.headlight, [0.06, 0.036, 0.034], [side * 0.365, 0.468, -2.1165]).castShadow =
      false; // Reversing lamp
    addBox(root, m.taillight, [0.1, 0.018, 0.01], [side * 0.42, 0.17, -2.129]).castShadow = false; // Reflector
    drape(
      root,
      m.black,
      side,
      topOf(ROOF),
      strip(
        [
          [0.43, -0.95],
          [0.43, -1.8],
        ],
        0.01,
      ),
      0.002,
    ); // Roof channel
  }
  drape(
    root,
    shade,
    1,
    bodyTop,
    strip(
      [
        [-0.47, 0.13],
        [-0.2, 0.142],
        [0.2, 0.142],
        [0.47, 0.13],
      ],
      0.008,
    ),
    0.002,
  ); // Hood front seam
  for (const offset of [-0.018, 0, 0.018]) {
    const slat = addBox(
      root,
      steel,
      [0.28, 0.006, 0.02],
      [0, 0.345 + offset * 0.92, 0.226 - offset * 0.39],
    ); // Grille slat
    slat.rotation.x = -NOSE_LEAN;
  }
  for (const y of [0.175, 0.19, 0.205]) addBox(root, steel, [0.44, 0.005, 0.02], [0, y, 0.2485]); // Intake slat
  drape(root, shade, -1, bodySide, disc([-1.93, 0.5], 0.045), 0.002); // Fuel flap seam
  drape(root, m.body, -1, bodySide, disc([-1.93, 0.5], 0.037), 0.004); // Fuel flap
  addBox(root, shade, [0.94, 0.007, 0.01], [0, 0.42, -2.118]); // Tailgate seam
  addBox(root, m.chrome, [0.05, 0.034, 0.01], [0, 0.475, -2.119]); // Tail badge
  addMesh(
    root,
    new THREE.CylinderGeometry(0.004, 0.006, 0.15, 6),
    m.black,
    0,
    0.94,
    -1.78,
  ).rotation.x = -0.75; // Antenna
  {
    addMesh(
      root,
      new THREE.CylinderGeometry(0.03, 0.03, 0.006, 12).rotateX(Math.PI / 2),
      m.black,
      0.36,
      0.14,
      -2.191,
    ).castShadow = false; // Exhaust bore
  }

  addRoundel(root, paint.number, paint.accent, 0.2, ROOF_TOP + 0.004, -1.42);
  const wheels = addWheels(root, AXLES, RIMS);

  // Brake calipers, fixed to the body just inside each rim's spokes.
  for (const { halfTrack, z, radius, width } of AXLES) {
    for (const side of [-1, 1]) {
      const pad = addBox(
        root,
        caliper,
        [0.005, radius * 0.32, radius * 0.46],
        [side * (halfTrack + width / 2 + 0.0055), radius + radius * 0.3, z - radius * 0.24],
      ); // Brake caliper
      pad.rotation.x = 0.5;
      pad.castShadow = false;
    }
  }
  return { root, wheels, centerZ: -0.95 };
}
