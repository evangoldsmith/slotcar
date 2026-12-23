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
import { addSoftLoft, disc, drape, paneOf, sideOf, strip, topOf, type Pair } from './surfaces';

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

/** The body's lines curve between sections, with its sharpest edges rounded off. */
const SOFT = { smooth: true, round: 1 };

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
  const shade = new THREE.MeshPhongMaterial({
    color: new THREE.Color(paint.body).multiplyScalar(0.45),
    shininess: 30,
  });
  const steel = new THREE.MeshPhongMaterial({ color: 0x7d828c, shininess: 60 });
  const caliper = new THREE.MeshPhongMaterial({ color: 0xd9a520, shininess: 60 });
  const amber = new THREE.MeshBasicMaterial({ color: 0xffa23a });

  addSoftLoft(root, m.body, BODY, { ...SOFT, arches: ARCHES });
  addSoftLoft(root, m.body, GLASS);
  addLoft(root, m.body, C_PILLARS);
  addLoft(root, m.glass, REAR_WINDOW);
  addLoft(root, m.body, ROOF);

  // Windows: panes set into the body-colored cabin, each on a slightly larger seal.
  const cabin = paneOf(GLASS);
  const windshield = (inset: number): [Pair[], Pair[]] => {
    const across = [2.05, 2.3, 2.65, 3, 3.35, 3.7, 3.95].map((p) => 3 + (p - 3) * (1 - inset));
    return [across.map((p): Pair => [0.06 + inset, p]), across.map((p): Pair => [0.94 - inset, p])];
  };
  drape(root, m.black, 1, cabin, windshield(0), 0.004); // Windshield seal
  drape(root, m.glass, 1, cabin, windshield(0.03), 0.009); // Windshield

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
    const mirror = addBox(root, m.body, [0.09, 0.06, 0.11], [side * 0.66, 0.585, -0.675]);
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
          [0.277, 0.23],
          [0.589, 0.13],
          [1.005, 0.09],
          [1.629, 0.09],
        ],
        [
          [0.277, 1.22],
          [0.589, 1.77],
          [0.974, 1.87],
          [1.629, 1.87],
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
          [0.3, 0.3],
          [0.6, 0.2],
          [1, 0.16],
          [1.6, 0.16],
        ],
        [
          [0.3, 1.15],
          [0.6, 1.7],
          [0.97, 1.8],
          [1.6, 1.8],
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
          [1.696, 0.09],
          [1.945, 0.13],
        ],
        [
          [1.696, 1.87],
          [1.904, 1.82],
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
          [1.7, 0.16],
          [1.94, 0.2],
        ],
        [
          [1.7, 1.8],
          [1.9, 1.75],
        ],
      ],
      0.009,
    ); // Rear side window
    for (const path of [
      [
        [0.45, 0.16],
        [0.48, 0],
        [0.5, -0.3],
        [0.47, -0.59],
      ],
    ] as Pair[][]) {
      drape(root, shade, side, bodyTop, strip(path, 0.008), 0.002); // Hood seam
    }
    for (const path of [
      [
        [-0.74, 0.16],
        [-0.74, 0.45],
        [-0.72, 0.49],
      ],
      [
        [-1.47, 0.16],
        [-1.47, 0.525],
      ],
      [
        [-0.74, 0.16],
        [-1.47, 0.16],
      ],
    ] as Pair[][]) {
      drape(root, shade, side, bodySide, strip(path, 0.008), 0.004); // Door seam
    }
    for (const path of [
      [
        [0.46, -1.96],
        [0.46, -2.17],
      ],
    ] as Pair[][]) {
      drape(root, shade, side, bodyTop, strip(path, 0.008), 0.002); // Trunk seam
    }
    // Headlight: two round projectors in chrome rings and an amber end.
    for (const x of [0.385, 0.465]) {
      const ring = addMesh(
        root,
        new THREE.TorusGeometry(0.024, 0.006, 6, 16),
        steel,
        side * x,
        0.41,
        0.272 - (x - 0.43) * 0.12,
      ); // Projector ring
      ring.rotation.x = -0.5;
      ring.castShadow = false;
    }
    const turn = addBox(root, amber, [0.034, 0.057, 0.022], [side * 0.525, 0.405, 0.251]); // Turn signal
    turn.rotation.set(-0.5, side * 0.12, 0, 'YXZ');
    turn.castShadow = false;
    for (const y of [0.18, 0.2, 0.22]) {
      addBox(root, steel, [0.12, 0.005, 0.02], [side * 0.44, y, 0.292]); // Side intake slat
    }

    // Vent slats behind the front wheel, and slats across the hood vents.
    for (const y of [0.37, 0.4, 0.43]) {
      drape(
        root,
        m.black,
        side,
        bodySide,
        strip(
          [
            [-0.63, y],
            [-0.71, y + 0.012],
          ],
          0.014,
        ),
        0.003,
      ); // Fender vent
    }
    for (const z of [-0.145, -0.12, -0.095]) {
      addBox(root, steel, [0.13, 0.004, 0.006], [side * 0.1, 0.509, z]); // Hood vent slat
    }

    // Tail: a ring inside each round lamp, the diffuser's fins, a reflector, and the wing's end plate.
    for (const x of [0.24, 0.46]) {
      const inner = addMesh(
        root,
        new THREE.TorusGeometry(0.034, 0.005, 6, 18),
        m.black,
        side * x,
        0.53,
        -2.241,
      ); // Taillight ring
      inner.castShadow = false;
    }
    for (const x of [0.08, 0.2]) {
      addBox(root, m.black, [0.014, 0.06, 0.12], [side * x, 0.13, -2.19]); // Diffuser fin
    }
    addBox(root, m.taillight, [0.12, 0.02, 0.01], [side * 0.46, 0.25, -2.224]).castShadow = false; // Reflector
    addBox(root, m.body, [0.022, 0.075, 0.23], [side * 0.625, 0.785, -2.08]); // Wing end plate
    drape(
      root,
      m.black,
      side,
      topOf(ROOF),
      strip(
        [
          [0.45, -1.04],
          [0.45, -1.5],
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
        [-0.45, 0.16],
        [0, 0.17],
        [0.45, 0.16],
      ],
      0.008,
    ),
    0.002,
  ); // Hood front seam
  drape(
    root,
    shade,
    1,
    bodyTop,
    strip(
      [
        [-0.46, -1.96],
        [0.46, -1.96],
      ],
      0.008,
    ),
    0.002,
  ); // Trunk front seam
  for (const offset of [-0.016, 0.004, 0.024]) {
    const slat = addBox(
      root,
      steel,
      [0.4, 0.005, 0.02],
      [0, 0.408 + offset * 0.88, 0.2635 - offset * 0.48],
    ); // Grille slat
    slat.rotation.x = -0.5;
  }
  const badge = addBox(root, m.taillight, [0.06, 0.026, 0.01], [0, 0.4125, 0.2715]); // Grille badge
  badge.rotation.x = -0.5;
  for (const y of [0.17, 0.19, 0.21, 0.23]) addBox(root, steel, [0.48, 0.005, 0.02], [0, y, 0.297]); // Intake slat
  addBox(root, m.black, [0.62, 0.02, 0.12], [0, 0.152, -2.19]); // Diffuser
  addBox(root, m.black, [1.22, 0.018, 0.012], [0, 0.807, -2.176]); // Wing edge
  drape(root, shade, -1, bodySide, disc([-2.09, 0.5], 0.042), 0.002); // Fuel flap seam
  drape(root, m.body, -1, bodySide, disc([-2.09, 0.5], 0.034), 0.004); // Fuel flap
  addMesh(
    root,
    new THREE.CylinderGeometry(0.004, 0.006, 0.15, 6),
    m.black,
    0,
    0.965,
    -1.45,
  ).rotation.x = -0.75; // Antenna
  for (const side of [-1, 1]) {
    addMesh(
      root,
      new THREE.CylinderGeometry(0.034, 0.034, 0.006, 12).rotateX(Math.PI / 2),
      m.black,
      side * 0.4,
      0.14,
      -2.291,
    ).castShadow = false; // Exhaust bore
  }

  addRoundel(root, paint.number, paint.accent, 0.2, ROOF_TOP + 0.004, -1.27);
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
  return { root, wheels, centerZ: -0.97 };
}
