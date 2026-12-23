// Toyota Supra (A80): smooth and rounded, proportioned from a side photo of
// the real car. A low soft nose with corners swept back, black headlight pods
// lying in the fender tops, a long hood, a bubble cabin with a rounded quarter
// window, wide rear hips and a one-piece hoop wing. Glass, lamps and intakes
// are draped over the bodywork so they follow its curves. Five-spoke rims
// with red calipers.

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

type Pair = readonly [number, number];

/** A rounded body cross-section, from the sill up over the fender crest to the middle of the hood. */
function section(
  z: number,
  halfWidth: number,
  waist: number,
  shoulder: number,
  [crestX, crestY]: Pair,
  center: number,
): LoftSection {
  return {
    z,
    outline: [
      [halfWidth - 0.06, 0.1],
      [halfWidth - 0.015, 0.15],
      [halfWidth, waist],
      [halfWidth - 0.03, shoulder],
      [crestX, crestY],
      [crestX * 0.6, (crestY + center) / 2 + 0.002],
      [0, center],
    ],
  };
}

/** Lower body, nose to tail. */
const BODY: readonly LoftSection[] = [
  section(0.25, 0.4, 0.2, 0.255, [0.33, 0.282], 0.292), // nose
  section(0.205, 0.485, 0.215, 0.285, [0.41, 0.315], 0.325),
  section(0.07, 0.575, 0.25, 0.345, [0.5, 0.396], 0.392),
  section(-0.07, 0.612, 0.28, 0.395, [0.525, 0.44], 0.428),
  section(-0.24, 0.63, 0.31, 0.432, [0.54, 0.474], 0.458), // front wheels
  section(-0.42, 0.625, 0.31, 0.446, [0.55, 0.493], 0.492),
  section(-0.57, 0.62, 0.31, 0.456, [0.56, 0.505], 0.516), // windshield base
  section(-1, 0.61, 0.3, 0.462, [0.575, 0.512], 0.515),
  section(-1.35, 0.622, 0.31, 0.484, [0.585, 0.53], 0.53),
  section(-1.73, 0.658, 0.335, 0.518, [0.6, 0.571], 0.57), // hips
  section(-2, 0.65, 0.34, 0.526, [0.585, 0.588], 0.594),
  section(-2.2, 0.605, 0.33, 0.512, [0.53, 0.574], 0.583), // deck edge
  section(-2.31, 0.535, 0.31, 0.415, [0.46, 0.452], 0.46), // tail
];

/** Cabin in body color: belt line, side curve, roof edge, then in to the middle of the roof. */
const CABIN: readonly LoftSection[] = [
  {
    z: -0.53,
    outline: [
      [0.55, 0.495],
      [0.54, 0.505],
      [0.46, 0.515],
      [0.25, 0.518],
      [0, 0.52],
    ],
  },
  {
    z: -0.98,
    outline: [
      [0.575, 0.51],
      [0.535, 0.62],
      [0.43, 0.705],
      [0.24, 0.727],
      [0, 0.733],
    ],
  },
  {
    z: -1.19,
    outline: [
      [0.58, 0.515],
      [0.545, 0.632],
      [0.44, 0.735],
      [0.25, 0.762],
      [0, 0.77],
    ],
  },
  {
    z: -1.45,
    outline: [
      [0.588, 0.53],
      [0.552, 0.635],
      [0.445, 0.72],
      [0.25, 0.747],
      [0, 0.755],
    ],
  },
  {
    z: -1.72,
    outline: [
      [0.595, 0.555],
      [0.552, 0.615],
      [0.435, 0.67],
      [0.25, 0.691],
      [0, 0.697],
    ],
  },
  {
    z: -2.02,
    outline: [
      [0.575, 0.582],
      [0.53, 0.599],
      [0.41, 0.612],
      [0.24, 0.618],
      [0, 0.62],
    ],
  },
  {
    z: -2.12,
    outline: [
      [0.52, 0.565],
      [0.48, 0.57],
      [0.38, 0.575],
      [0.22, 0.578],
      [0, 0.578],
    ],
  },
];
const ROOF_TOP = 0.77;

/** Black chin lip, swept back with the nose. */
const LIP: readonly LoftSection[] = (
  [
    [0.285, 0.37],
    [0.235, 0.49],
    [0.09, 0.59],
    [-0.01, 0.605],
  ] as const
).map(([z, x]) => ({
  z,
  outline: [
    [x, 0.082],
    [x, 0.114],
    [0, 0.114],
  ],
}));

const AXLES: readonly Axle[] = [
  { halfTrack: 0.53, z: -0.24, radius: 0.205, width: 0.18 },
  { halfTrack: 0.55, z: -1.73, radius: 0.21, width: 0.2 },
];
const RIMS = { size: 0.8, spokes: 5, spokeWidth: 0.32 };
const ARCHES: readonly WheelArch[] = [
  { z: -0.24, y: 0.205, radius: 0.222 },
  { z: -1.73, y: 0.21, radius: 0.228 },
];

/** A loft's outline at any z, between the two sections either side. */
function outlineAt(loft: readonly LoftSection[], z: number): Pair[] {
  const found = loft.findIndex((s) => s.z <= z);
  const i = found < 0 ? loft.length - 1 : Math.max(1, found);
  const [a, b] = [loft[i - 1], loft[i]];
  const t = (z - a.z) / (b.z - a.z);
  return a.outline.map(([x, y], k): Pair => [
    x + (b.outline[k][0] - x) * t,
    y + (b.outline[k][1] - y) * t,
  ]);
}

type Surface = (p: Pair) => THREE.Vector3;

/** The upper surface of a loft: the point above (x, z). */
const top =
  (loft: readonly LoftSection[]): Surface =>
  ([x, z]) => {
    const outline = outlineAt(loft, z);
    let k = outline.length - 2;
    while (k > 0 && outline[k][0] < Math.abs(x)) k--;
    const [[x0, y0], [x1, y1]] = [outline[k], outline[k + 1]];
    return new THREE.Vector3(x, y0 + ((y1 - y0) * (Math.abs(x) - x0)) / (x1 - x0), z);
  };

/** The side of a loft: the point out from (z, y). */
const flank =
  (loft: readonly LoftSection[]): Surface =>
  ([z, y]) => {
    const outline = outlineAt(loft, z);
    let k = 0;
    while (k < outline.length - 2 && outline[k + 1][1] < y) k++;
    const [[x0, y0], [x1, y1]] = [outline[k], outline[k + 1]];
    return new THREE.Vector3(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0), y, z);
  };

/** The surface's outward direction at a point; `out` says which way is out. */
function normalAt(surface: Surface, [a, b]: Pair, out: THREE.Vector3): THREE.Vector3 {
  const e = 0.01;
  const da = surface([a + e, b]).sub(surface([a - e, b]));
  const db = surface([a, b + e]).sub(surface([a, b - e]));
  const normal = da.cross(db).normalize();
  return normal.dot(out) < 0 ? normal.negate() : normal;
}

const UP = new THREE.Vector3(0, 1, 0);
const OUT = new THREE.Vector3(1, 0, 0);
const CORNER = new THREE.Vector3(0.7, 0, 0.7);
const DRAPE_ROWS = 6;

/**
 * A thin skin laid over a surface, filling the area between two edges (each a
 * list of points in the surface's own two coordinates). Mirrored to the left
 * when `side` is -1.
 */
function drape(
  root: THREE.Group,
  material: THREE.Material,
  side: number,
  surface: Surface,
  out: THREE.Vector3,
  edges: readonly [readonly Pair[], readonly Pair[]],
  lift = 0.007,
): THREE.Mesh {
  const [first, last] = edges;
  const at = (i: number, row: number): THREE.Vector3 => {
    const t = row / DRAPE_ROWS;
    const p: Pair = [
      first[i][0] + (last[i][0] - first[i][0]) * t,
      first[i][1] + (last[i][1] - first[i][1]) * t,
    ];
    const point = surface(p).addScaledVector(out, lift);
    point.x *= side;
    return point;
  };
  const facing = out.clone();
  facing.x *= side;
  const triangles: THREE.Vector3[] = [];
  for (let i = 0; i + 1 < first.length; i++) {
    for (let row = 0; row < DRAPE_ROWS; row++) {
      const [a, b, c, d] = [at(i, row), at(i + 1, row), at(i, row + 1), at(i + 1, row + 1)];
      for (const [p, q, r] of [
        [a, b, c],
        [b, d, c],
      ]) {
        const normal = q.clone().sub(p).cross(r.clone().sub(p));
        if (normal.dot(facing) < 0) triangles.push(p, r, q);
        else triangles.push(p, q, r);
      }
    }
  }
  const middle = new THREE.Box3().setFromPoints(triangles).getCenter(new THREE.Vector3());
  const geometry = new THREE.BufferGeometry().setFromPoints(triangles);
  geometry.translate(-middle.x, -middle.y, -middle.z);
  geometry.computeVertexNormals();
  return addMesh(root, geometry, material, middle.x, middle.y, middle.z);
}

/** A round lamp sitting flush on the upper body at (x, z). */
function lamp(
  root: THREE.Group,
  material: THREE.Material,
  side: number,
  at: Pair,
  radius: number,
): void {
  const surface = top(BODY);
  const normal = normalAt(surface, at, UP);
  const point = surface(at).addScaledVector(normal, 0.01);
  normal.x *= side;
  const mesh = addMesh(
    root,
    new THREE.CylinderGeometry(radius, radius, 0.012, 14),
    material,
    side * point.x,
    point.y,
    point.z,
  );
  mesh.quaternion.setFromUnitVectors(UP, normal);
  mesh.castShadow = false;
}

/** The hoop wing's path on the right side, from the middle out and down: x, y, front z and back z. */
const HOOP: readonly (readonly [number, number, number, number])[] = [
  [0, 0.812, -2.09, -2.27],
  [0.42, 0.808, -2.09, -2.27],
  [0.51, 0.79, -2.085, -2.27],
  [0.55, 0.745, -2.065, -2.262],
  [0.562, 0.67, -2.02, -2.24],
  [0.572, 0.56, -1.92, -2.215],
];
const HOOP_THICKNESS = 0.042;

/** The rear wing: one bent band from hip to hip. */
function hoop(root: THREE.Group, material: THREE.Material): THREE.Mesh {
  const path = [
    ...HOOP.slice(1)
      .reverse()
      .map(([x, y, front, back]) => [-x, y, front, back] as const),
    ...HOOP,
  ];
  const rings = path.map(([x, y, front, back], i) => {
    const before = path[Math.max(0, i - 1)];
    const after = path[Math.min(path.length - 1, i + 1)];
    const normal = new THREE.Vector2(before[1] - after[1], after[0] - before[0])
      .normalize()
      .multiplyScalar(HOOP_THICKNESS);
    return [
      new THREE.Vector3(x, y, front),
      new THREE.Vector3(x, y, back),
      new THREE.Vector3(x - normal.x, y - normal.y, back),
      new THREE.Vector3(x - normal.x, y - normal.y, front),
    ];
  });
  const triangles: THREE.Vector3[] = [];
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      const [a, b, c, d] = [rings[i][k], rings[i][j], rings[i + 1][k], rings[i + 1][j]];
      triangles.push(a, c, b, b, c, d);
    }
  }
  const middle = new THREE.Box3().setFromPoints(triangles).getCenter(new THREE.Vector3());
  const geometry = new THREE.BufferGeometry().setFromPoints(triangles);
  geometry.translate(-middle.x, -middle.y, -middle.z);
  geometry.computeVertexNormals();
  return addMesh(root, geometry, material, middle.x, middle.y, middle.z);
}

export function createSupraModel(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);
  const amber = new THREE.MeshBasicMaterial({ color: 0xffa630 });
  const pod = new THREE.MeshPhongMaterial({ color: 0x24262d, shininess: 90 });
  const caliper = new THREE.MeshPhongMaterial({ color: 0xd62828, shininess: 60 });
  const [bodyTop, bodySide] = [top(BODY), flank(BODY)];
  const [cabinTop, cabinSide] = [top(CABIN), flank(CABIN)];

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.body, CABIN);
  addLoft(root, m.black, LIP);

  // Windshield: its base bows forward in the middle, with body-colored pillars left either side.
  const across = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
  drape(root, m.glass, 1, cabinTop, UP, [
    across.map((t): Pair => [t * 0.445, -0.575 - 0.05 * t * t]),
    across.map((t): Pair => [t * 0.385, -1 + 0.02 * t * t]),
  ]);
  // Hatch glass: a wide band down the middle, narrowing a little toward the deck.
  drape(root, m.glass, 1, cabinTop, UP, [
    across.map((t): Pair => [t * 0.375, -1.52 - 0.02 * t * t]),
    across.map((t): Pair => [t * 0.36, -1.985 + 0.04 * t * t]),
  ]);

  // Nose: one wide intake with a body-colored bar low across it, and the emblem on the hood edge.
  addBox(root, m.black, [0.62, 0.078, 0.02], [0, 0.19, 0.246]); // Main intake
  addBox(root, m.body, [0.6, 0.012, 0.02], [0, 0.172, 0.252]); // Intake bar
  addBox(root, m.chrome, [0.045, 0.01, 0.028], [0, 0.318, 0.218]).rotation.x = 0.6; // Emblem

  for (const side of [-1, 1]) {
    // Headlight: a black pod lying in the fender top, two bright round lamps and an amber one outside.
    drape(root, pod, side, bodyTop, UP, [
      [
        [0.25, 0.202],
        [0.32, 0.2],
        [0.39, 0.18],
        [0.455, 0.14],
        [0.5, 0.085],
      ],
      [
        [0.262, 0.1],
        [0.335, 0.066],
        [0.4, 0.04],
        [0.465, 0.018],
        [0.51, 0.012],
      ],
    ]);
    lamp(root, m.headlight, side, [0.312, 0.142], 0.04);
    lamp(root, m.headlight, side, [0.397, 0.108], 0.038);
    lamp(root, amber, side, [0.466, 0.07], 0.027);

    // Corner intake: a dark opening wrapped round the bumper corner, under the headlight.
    drape(
      root,
      m.black,
      side,
      bodySide,
      CORNER,
      [
        [
          [0.203, 0.155],
          [0.15, 0.155],
          [0.1, 0.16],
        ],
        [
          [0.203, 0.225],
          [0.15, 0.24],
          [0.085, 0.25],
        ],
      ],
      0.012,
    );
    // Side markers: amber ahead of the front wheel, red behind the rear one.
    drape(root, amber, side, bodySide, OUT, [
      [
        [0.06, 0.275],
        [0.015, 0.28],
      ],
      [
        [0.06, 0.3],
        [0.015, 0.305],
      ],
    ]).castShadow = false;
    drape(root, m.taillight, side, bodySide, OUT, [
      [
        [-2.1, 0.33],
        [-2.17, 0.33],
      ],
      [
        [-2.1, 0.355],
        [-2.17, 0.355],
      ],
    ]).castShadow = false;

    // Door glass: rising along the pillar, then along the roof edge.
    drape(root, m.glass, side, cabinSide, OUT, [
      [
        [-0.71, 0.522],
        [-0.85, 0.524],
        [-1.0, 0.527],
        [-1.16, 0.531],
        [-1.33, 0.538],
      ],
      [
        [-0.71, 0.53],
        [-0.85, 0.606],
        [-1.0, 0.68],
        [-1.16, 0.7],
        [-1.33, 0.7],
      ],
    ]);
    // Quarter window: tapering to a rounded end behind the door.
    drape(root, m.glass, side, cabinSide, OUT, [
      [
        [-1.365, 0.54],
        [-1.45, 0.546],
        [-1.54, 0.556],
        [-1.61, 0.575],
        [-1.635, 0.592],
      ],
      [
        [-1.365, 0.697],
        [-1.45, 0.684],
        [-1.54, 0.655],
        [-1.61, 0.622],
        [-1.635, 0.6],
      ],
    ]);

    // Door scoop: the dark intake low behind the door, ahead of the rear wheel.
    drape(root, m.black, side, bodySide, OUT, [
      [
        [-1.36, 0.19],
        [-1.4, 0.18],
        [-1.45, 0.19],
      ],
      [
        [-1.38, 0.215],
        [-1.42, 0.3],
        [-1.455, 0.315],
      ],
    ]);
    addBox(root, m.black, [0.02, 0.018, 0.085], [side * 0.618, 0.44, -1.24]); // Door handle
    addBox(root, m.accent, [0.03, 0.035, 1.04], [side * 0.6, 0.115, -0.99]); // Sill
    const stalk = addBox(root, m.body, [0.07, 0.025, 0.04], [side * 0.595, 0.535, -0.74]); // Mirror stalk
    stalk.rotation.z = side * 0.3;
    const mirror = addBox(root, m.body, [0.085, 0.062, 0.07], [side * 0.655, 0.565, -0.75]); // Mirror
    mirror.rotation.y = side * -0.25;

    // Taillight: a dark pod on the sloping tail with four round lamps.
    drape(root, pod, side, bodyTop, UP, [
      [
        [0.15, -2.232],
        [0.3, -2.23],
        [0.44, -2.228],
        [0.47, -2.24],
      ],
      [
        [0.16, -2.298],
        [0.3, -2.3],
        [0.42, -2.298],
        [0.455, -2.285],
      ],
    ]);
    lamp(root, amber, side, [0.42, -2.263], 0.032);
    lamp(root, m.taillight, side, [0.345, -2.264], 0.034);
    lamp(root, m.taillight, side, [0.27, -2.265], 0.034);
    lamp(root, m.headlight, side, [0.2, -2.266], 0.028);
  }

  hoop(root, m.body); // Hoop wing

  // Tail: emblem, plate recess, a dark diffuser and a single exhaust on the left.
  addBox(root, m.chrome, [0.05, 0.03, 0.012], [0, 0.522, -2.262]).rotation.x = 0.73; // Tail emblem
  addBox(root, m.black, [0.3, 0.075, 0.015], [0, 0.35, -2.31]); // Plate recess
  addBox(root, m.black, [0.92, 0.045, 0.08], [0, 0.112, -2.285]); // Diffuser
  addMesh(
    root,
    new THREE.CylinderGeometry(0.045, 0.045, 0.13, 14).rotateX(Math.PI / 2),
    m.chrome,
    0.34,
    0.135,
    -2.31,
  ).castShadow = false;

  addRoundel(root, paint.number, paint.accent, 0.15, ROOF_TOP + 0.006, -1.22);
  const wheels = addWheels(root, AXLES, RIMS);

  // Red brake calipers, fixed to the body just inside each rim's spokes.
  for (const { halfTrack, z, radius, width } of AXLES) {
    for (const side of [-1, 1]) {
      const pad = addBox(
        root,
        caliper,
        [0.005, radius * 0.34, radius * 0.5],
        [side * (halfTrack + width / 2 + 0.0055), radius + radius * 0.3, z - radius * 0.25],
      );
      pad.rotation.x = 0.5;
      pad.castShadow = false;
    }
  }
  return { root, wheels, centerZ: -1.03 };
}
