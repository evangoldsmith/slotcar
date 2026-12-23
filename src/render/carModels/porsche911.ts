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
import { addSoftLoft, disc, drape, paneOf, sideOf, strip, topOf, type Pair } from './surfaces';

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
      [0.3, 0.83],
      [0, 0.845],
    ],
  },
  {
    z: -1.72,
    outline: [
      [0.32, 0.752],
      [0, 0.768],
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

/** The body's lines curve between sections, with its sharpest edges rounded off. */
const SOFT = { smooth: true, round: 0 };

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
  const shade = new THREE.MeshPhongMaterial({
    color: new THREE.Color(paint.body).multiplyScalar(0.5),
    shininess: 30,
  });
  const steel = new THREE.MeshPhongMaterial({ color: 0x8d929c, shininess: 60 });
  const caliper = new THREE.MeshPhongMaterial({ color: 0xc9ccd2, shininess: 60 });
  const crest = new THREE.MeshPhongMaterial({ color: 0xb3541e, shininess: 80 });
  const indicator = flatMaterial(INDICATOR_COLOR);

  addSoftLoft(root, m.body, BODY, { ...SOFT, arches: ARCHES });
  addSoftLoft(root, m.body, GLASS);
  addSoftLoft(root, m.body, FASTBACK, SOFT);
  addLoft(root, m.glass, REAR_WINDOW);
  addLoft(root, m.body, ROOF);

  // Windows: panes set into the body-colored cabin, each on a slightly larger seal.
  const cabin = paneOf(GLASS);
  const windshield = (inset: number): [Pair[], Pair[]] => {
    const across = [2.05, 2.3, 2.65, 3, 3.35, 3.7, 3.95].map((p) => 3 + (p - 3) * (1 - inset));
    return [across.map((p): Pair => [0.08 + inset, p]), across.map((p): Pair => [0.94 - inset, p])];
  };
  drape(root, m.chrome, 1, cabin, windshield(0), 0.004); // Windshield seal
  drape(root, m.glass, 1, cabin, windshield(0.03), 0.009); // Windshield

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
    addBox(root, m.taillight, [0.12, 0.06, 0.03], [side * 0.41, 0.34, -2.2]).castShadow = false;
  }

  // Full-width chrome bumpers.
  addBox(root, m.chrome, [0.94, 0.045, 0.05], [0, 0.205, 0.27]);
  addBox(root, m.chrome, [0.94, 0.045, 0.05], [0, 0.205, -2.215]);

  // Engine lid: five black louvers lying on the slope, and the tail badge strip.
  const tailTop = topOf(FASTBACK, SOFT);
  for (let i = 0; i < 5; i++) {
    const z = -1.83 - i * 0.032;
    drape(
      root,
      m.black,
      1,
      tailTop,
      strip(
        [
          [-0.17, z],
          [0.17, z],
        ],
        0.017,
      ),
      0.004,
    ); // Louver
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

  // Finer detail: panel seams, glass, lamps, grilles and trim.
  const [bodyTop, bodySide] = [topOf(BODY, SOFT), sideOf(BODY, SOFT)];
  for (const side of [-1, 1]) {
    // Side glass on its seals.
    drape(
      root,
      m.chrome,
      side,
      cabin,
      [
        [
          [0.308, 0.38],
          [0.589, 0.23],
          [1.005, 0.15],
          [1.598, 0.15],
        ],
        [
          [0.308, 1.27],
          [0.589, 1.75],
          [0.974, 1.85],
          [1.598, 1.85],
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
          [0.33, 0.45],
          [0.6, 0.3],
          [1, 0.22],
          [1.57, 0.22],
        ],
        [
          [0.33, 1.2],
          [0.6, 1.68],
          [0.97, 1.78],
          [1.57, 1.78],
        ],
      ],
      0.009,
    ); // Door window
    drape(
      root,
      m.chrome,
      side,
      cabin,
      [
        [
          [1.656, 0.15],
          [1.905, 0.23],
        ],
        [
          [1.656, 1.85],
          [1.864, 1.67],
        ],
      ],
      0.004,
    ); // Quarter window seal
    drape(
      root,
      m.glass,
      side,
      cabin,
      [
        [
          [1.66, 0.22],
          [1.9, 0.3],
        ],
        [
          [1.66, 1.78],
          [1.86, 1.6],
        ],
      ],
      0.009,
    ); // Quarter window
    for (const path of [
      [
        [0.2, 0.2],
        [0.262, 0.08],
        [0.285, -0.15],
        [0.285, -0.4],
        [0.25, -0.57],
      ],
    ] as Pair[][]) {
      drape(root, shade, side, bodyTop, strip(path, 0.008), 0.005); // Hood seam
    }
    for (const path of [
      [
        [-0.75, 0.18],
        [-0.75, 0.44],
      ],
      [
        [-1.43, 0.2],
        [-1.43, 0.47],
      ],
      [
        [-0.75, 0.18],
        [-1.43, 0.18],
      ],
    ] as Pair[][]) {
      drape(root, shade, side, bodySide, strip(path, 0.008), 0.004); // Door seam
    }
    for (const path of [
      [
        [0.24, -1.77],
        [0.255, -1.95],
        [0.25, -2.14],
      ],
    ] as Pair[][]) {
      drape(root, shade, side, tailTop, strip(path, 0.008), 0.002); // Engine lid seam
    }
    // Horn grille slats, and chrome frames and amber ends on the taillights.
    for (const y of [0.246, 0.255, 0.264]) {
      addBox(root, steel, [0.11, 0.004, 0.02], [side * 0.25, y, 0.27]); // Horn grille slat
    }
    addBox(root, m.chrome, [0.14, 0.078, 0.026], [side * 0.41, 0.34, -2.196]); // Taillight frame
    addBox(root, indicator, [0.036, 0.06, 0.032], [side * 0.451, 0.34, -2.201]).castShadow = false; // Rear turn signal
    addBox(root, m.taillight, [0.05, 0.02, 0.01], [side * 0.36, 0.275, -2.203]).castShadow = false; // Reflector
    // Fog lamp on the bumper.
    addMesh(
      root,
      new THREE.CylinderGeometry(0.03, 0.024, 0.03, 14).rotateX(Math.PI / 2),
      m.chrome,
      side * 0.1,
      0.25,
      0.29,
    ).castShadow = false; // Fog lamp rim
    addMesh(
      root,
      new THREE.CylinderGeometry(0.023, 0.023, 0.012, 14).rotateX(Math.PI / 2),
      m.headlight,
      side * 0.1,
      0.25,
      0.302,
    ).castShadow = false; // Fog lamp
  }
  drape(
    root,
    shade,
    1,
    bodyTop,
    strip(
      [
        [-0.2, 0.2],
        [-0.1, 0.214],
        [0.1, 0.214],
        [0.2, 0.2],
      ],
      0.008,
    ),
    0.002,
  ); // Hood front seam
  drape(
    root,
    m.chrome,
    1,
    tailTop,
    strip(
      [
        [-0.305, -1.5],
        [-0.33, -1.735],
        [0, -1.735],
        [0.33, -1.735],
        [0.305, -1.5],
      ],
      0.018,
    ),
    0.012,
  ); // Rear window trim
  drape(
    root,
    shade,
    1,
    tailTop,
    strip(
      [
        [-0.24, -1.77],
        [0.24, -1.77],
      ],
      0.008,
    ),
    0.002,
  ); // Engine lid top seam
  drape(root, m.chrome, 1, bodyTop, disc([0, 0.12], 0.026), 0.007); // Hood crest rim
  drape(root, crest, 1, bodyTop, disc([0, 0.12], 0.018), 0.01); // Hood crest
  drape(root, shade, 1, bodyTop, disc([0.45, -0.2], 0.045), 0.002); // Fuel flap seam
  drape(root, m.body, 1, bodyTop, disc([0.45, -0.2], 0.037), 0.004); // Fuel flap
  addBox(root, m.black, [0.24, 0.08, 0.01], [0, 0.275, -2.203]); // Plate
  {
    addMesh(
      root,
      new THREE.CylinderGeometry(0.026, 0.026, 0.006, 12).rotateX(Math.PI / 2),
      m.black,
      -0.3,
      0.15,
      -2.251,
    ).castShadow = false; // Exhaust bore
  }

  addRoundel(root, paint.number, paint.accent, 0.15, ROOF_TOP + 0.004, -1.25);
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
