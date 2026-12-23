// Volkswagen Type 2 bus (split-screen): a tall rounded box with the driver
// right at the front. A soft nose with a two-pane windshield, a chrome belt
// line that dips into a V down the front, round headlights and a big plain
// badge, a wide wraparound bumper, and a roof in the accent color with a visor
// over the windshield. Dark tyres tucked under the body, plain hubcaps.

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

/** The body's side, from sill to gutter, as (half-width, height). */
const SIDE: readonly Pair[] = [
  [0.468, 0.12],
  [0.501, 0.19],
  [0.51, 0.42],
  [0.506, 0.65],
  [0.463, 0.92],
];
const GUTTER_Y = 0.92;

/** The body behind the nose: the side profile carried straight back, drawn in at the tail's corners. */
const BODY: readonly LoftSection[] = (
  [
    [0, 0],
    [-0.6, 0],
    [-1.3, 0],
    [-1.95, 0],
    [-2.08, 0.03],
    [-2.17, 0.09],
    [-2.22, 0.16],
  ] as const
).map(([z, drawnIn]) => ({
  z,
  outline: [...SIDE.map(([x, y]): Pair => [x - drawnIn, y]), [0, GUTTER_Y] as const],
}));
const TAIL_Z = -2.22;

/** The nose's center line, from sill to gutter, as (how far forward, height): upright, then leaning back at the windshield. */
const NOSE: readonly Pair[] = [
  [0.19, 0.12],
  [0.23, 0.19],
  [0.25, 0.35],
  [0.25, 0.52],
  [0.235, 0.65],
  [0.155, 0.92],
];
/** The nose seen from above: share of the half-width out, against share of the way forward. */
const NOSE_PLAN: readonly Pair[] = [
  [0, 1],
  [0.3, 0.975],
  [0.55, 0.9],
  [0.76, 0.72],
  [0.9, 0.44],
  [0.97, 0.2],
  [1, 0],
];

/** Roof in the accent color: gutter lip, then curving up to the middle. A visor reaches over the windshield. */
const ROOF: readonly LoftSection[] = (
  [
    [0.1554, 0.341, 0.015],
    [0.1074, 0.4165, 0.045],
    [0.0018, 0.4665, 0.09],
    [-0.1806, 0.4812, 0.125],
    [-0.5646, 0.4831, 0.145],
    [-1.5246, 0.4831, 0.145],
    [-1.9566, 0.4763, 0.12],
    [-2.1294, 0.4243, 0.075],
    [-2.2254, 0.341, 0.03],
  ] as const
).map(([z, w, rise]) => ({
  z,
  outline: [
    [w, 0.902],
    [w, 0.932],
    [w * 0.87, 0.932 + rise * 0.52],
    [w * 0.52, 0.932 + rise * 0.88],
    [0, 0.932 + rise],
  ],
}));
const ROOF_TOP = 0.932 + 0.145;

const AXLES: readonly Axle[] = [
  { halfTrack: 0.42, z: -0.24, radius: 0.2, width: 0.15 },
  { halfTrack: 0.42, z: -1.64, radius: 0.2, width: 0.15 },
];
const ARCHES: readonly WheelArch[] = [
  { z: -0.24, y: 0.2, radius: 0.216 },
  { z: -1.64, y: 0.2, radius: 0.216 },
];

/** The second value of a list of pairs where the first (rising or falling) reaches `at`. */
function along(pairs: readonly Pair[], at: number): number {
  let i = 0;
  const rising = pairs[pairs.length - 1][0] > pairs[0][0];
  while (i < pairs.length - 2 && (rising ? pairs[i + 1][0] < at : pairs[i + 1][0] > at)) i++;
  const [[a0, b0], [a1, b1]] = [pairs[i], pairs[i + 1]];
  return b0 + ((b1 - b0) * (at - a0)) / (a1 - a0);
}
const flip = (pairs: readonly Pair[]): Pair[] => pairs.map(([a, b]) => [b, a]);
const SIDE_BY_Y = flip(SIDE);
const NOSE_BY_Y = flip(NOSE);

type Surface = (p: Pair) => THREE.Vector3;

/** The nose at (share of the half-width out from the middle, height). */
const nose: Surface = ([out, y]) =>
  new THREE.Vector3(
    out * along(SIDE_BY_Y, y),
    y,
    Math.max(0, along(NOSE_BY_Y, y) * along(NOSE_PLAN, out)),
  );

/** The body's side at (z, height). */
const flank: Surface = ([z, y]) => {
  const drawnIn = along(
    BODY.map((s): Pair => [s.z, SIDE[0][0] - s.outline[0][0]]),
    z,
  );
  return new THREE.Vector3(along(SIDE_BY_Y, y) - drawnIn, y, z);
};

/** The surface's outward direction at a point. */
function normalAt(surface: Surface, [a, b]: Pair): THREE.Vector3 {
  const e = 0.01;
  const da = surface([a + e, b]).sub(surface([a - e, b]));
  const db = surface([a, b + e]).sub(surface([a, b - e]));
  const normal = da.cross(db).normalize();
  return normal.x + normal.z < 0 ? normal.negate() : normal;
}

/** Adds loose triangles as one mesh placed at its own middle. */
function addTriangles(
  root: THREE.Group,
  material: THREE.Material,
  triangles: THREE.Vector3[],
): THREE.Mesh {
  const middle = new THREE.Box3().setFromPoints(triangles).getCenter(new THREE.Vector3());
  const geometry = new THREE.BufferGeometry().setFromPoints(triangles);
  geometry.translate(-middle.x, -middle.y, -middle.z);
  geometry.computeVertexNormals();
  return addMesh(root, geometry, material, middle.x, middle.y, middle.z);
}

const DRAPE_ROWS = 6;

/**
 * A thin skin laid over a surface between two edges (lists of points in the
 * surface's own coordinates), mirrored to the left when `side` is -1.
 */
function drape(
  root: THREE.Group,
  material: THREE.Material,
  side: number,
  surface: Surface,
  [first, last]: readonly [readonly Pair[], readonly Pair[]],
  lift = 0.007,
): THREE.Mesh {
  const at = (i: number, row: number) => {
    const t = row / DRAPE_ROWS;
    const p: Pair = [
      first[i][0] + (last[i][0] - first[i][0]) * t,
      first[i][1] + (last[i][1] - first[i][1]) * t,
    ];
    const normal = normalAt(surface, p);
    return { point: surface(p).addScaledVector(normal, lift), normal };
  };
  const triangles: THREE.Vector3[] = [];
  for (let i = 0; i + 1 < first.length; i++) {
    for (let row = 0; row < DRAPE_ROWS; row++) {
      const [a, b, c, d] = [at(i, row), at(i + 1, row), at(i, row + 1), at(i + 1, row + 1)];
      for (const [p, q, r] of [
        [a, b, c],
        [b, d, c],
      ]) {
        const facing = q.point.clone().sub(p.point).cross(r.point.clone().sub(p.point));
        const outward = facing.dot(p.normal) > 0 === side > 0;
        triangles.push(p.point.clone(), ...(outward ? [q, r] : [r, q]).map((v) => v.point.clone()));
      }
    }
  }
  for (const point of triangles) point.x *= side;
  return addTriangles(root, material, triangles);
}

/** The edges of a window with clipped corners, `from` to `to` across and between two heights. */
function pane(
  from: number,
  to: number,
  bottom: number,
  top: number,
  corner = 0.022,
): [Pair[], Pair[]] {
  const clip = (to - from) * 0.09;
  // Extra stops where the nose changes angle, so a pane bends with it.
  const bends = NOSE_PLAN.map(([out]) => out).filter((out) => out > from + clip && out < to - clip);
  const stops = [from, from + clip, ...bends, to - clip, to];
  const ends = stops.map((_, i) => (i === 0 || i === stops.length - 1 ? corner : 0));
  return [
    stops.map((s, i): Pair => [s, bottom + ends[i]]),
    stops.map((s, i): Pair => [s, top - ends[i]]),
  ];
}

/** A round fitting set square on the nose, such as a lamp or its rim. */
function disc(
  root: THREE.Group,
  material: THREE.Material,
  side: number,
  at: Pair,
  radius: number,
  depth: number,
): void {
  const normal = normalAt(nose, at);
  const point = nose(at).addScaledVector(normal, depth / 2);
  normal.x *= side;
  const mesh = addMesh(
    root,
    new THREE.CylinderGeometry(radius * 0.92, radius, depth, 16),
    material,
    side * point.x,
    point.y,
    point.z,
  );
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
}

/** A bumper: a bevelled blade swept along a path of (x, z) points, listed right side to left. */
function bumper(
  root: THREE.Group,
  material: THREE.Material,
  half: readonly Pair[],
  outward: number,
): void {
  const path = [
    ...half,
    ...half
      .slice(0, -1)
      .reverse()
      .map(([x, z]): Pair => [-x, z]),
  ];
  /** The blade's cross-section: how far out from the path, and height. */
  const blade: readonly Pair[] = [
    [0, 0.135],
    [0.045, 0.15],
    [0.055, 0.195],
    [0.012, 0.232],
    [-0.02, 0.232],
    [-0.02, 0.135],
  ];
  const rings = path.map(([x, z], i) => {
    const before = path[Math.max(0, i - 1)];
    const after = path[Math.min(path.length - 1, i + 1)];
    const normal = new THREE.Vector2(after[1] - before[1], before[0] - after[0])
      .normalize()
      .multiplyScalar(outward);
    return blade.map(([out, y]) => new THREE.Vector3(x + normal.x * out, y, z + normal.y * out));
  });
  const triangles: THREE.Vector3[] = [];
  const add = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) =>
    outward > 0 ? triangles.push(a, b, c) : triangles.push(a, c, b);
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < blade.length; k++) {
      const j = (k + 1) % blade.length;
      add(rings[i][k], rings[i][j], rings[i + 1][k]);
      add(rings[i][j], rings[i + 1][j], rings[i + 1][k]);
    }
  }
  const last = rings[rings.length - 1];
  for (let k = 1; k + 1 < blade.length; k++) {
    add(rings[0][0], rings[0][k + 1], rings[0][k]);
    add(last[0], last[k], last[k + 1]);
  }
  addTriangles(root, material, triangles);
}

/** The belt line on the nose, from the side round and down to the point of the V: share out, and height. */
const V_PATH: readonly Pair[] = [
  [1, 0.645],
  [0.95, 0.642],
  [0.88, 0.628],
  [0.78, 0.592],
  [0.62, 0.52],
  [0.42, 0.42],
  [0.2, 0.31],
  [0, 0.21],
];
const TRIM = 0.03;

export function createBusModel(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.accent, ROOF);

  // Nose: the rounded front, from one side of the body round to the other.
  const heights = [...new Set([...SIDE, ...NOSE].map(([, y]) => y))].sort((a, b) => a - b);
  const shell: THREE.Vector3[] = [];
  for (let k = 0; k + 1 < heights.length; k++) {
    for (let i = 0; i + 1 < NOSE_PLAN.length; i++) {
      const [out, next] = [NOSE_PLAN[i][0], NOSE_PLAN[i + 1][0]];
      const [a, b] = [nose([out, heights[k]]), nose([next, heights[k]])];
      const [c, d] = [nose([out, heights[k + 1]]), nose([next, heights[k + 1]])];
      const left = [a, c, b, b, c, d].map((v) => v.clone().setX(-v.x));
      shell.push(a, b, c, b, d, c, ...left);
    }
  }
  addTriangles(root, m.body, shell); // Nose shell

  // Badge: a plain chrome ring with a body-colored middle and a chrome center.
  disc(root, m.chrome, 1, [0, 0.475], 0.1, 0.018); // Badge ring
  disc(root, m.body, 1, [0, 0.475], 0.08, 0.021); // Badge middle
  disc(root, m.chrome, 1, [0, 0.475], 0.045, 0.026); // Badge center

  for (const side of [-1, 1]) {
    // Split windshield: one pane each side of the middle pillar.
    drape(root, m.glass, side, nose, pane(0.07, 0.83, 0.685, 0.878));

    // V trim: the chrome belt line dipping down the nose to a point.
    drape(
      root,
      m.chrome,
      side,
      nose,
      [
        V_PATH.map(([out, y]): Pair => [out, y - TRIM / 2 - (1 - out) * 0.006]),
        V_PATH.map(([out, y]): Pair => [out, y + TRIM / 2 + (1 - out) * 0.006]),
      ],
      0.013,
    );
    // Belt trim: the same line carried straight back along the side.
    drape(
      root,
      m.chrome,
      side,
      flank,
      [
        [0, -0.7, -1.4, -1.95, -2.08, -2.16].map((z): Pair => [z, 0.63]),
        [0, -0.7, -1.4, -1.95, -2.08, -2.16].map((z): Pair => [z, 0.66]),
      ],
      0.013,
    );

    // Headlight in a wide chrome rim, and a small red signal lamp above it.
    disc(root, m.chrome, side, [0.735, 0.355], 0.078, 0.03); // Headlight rim
    disc(root, m.headlight, side, [0.735, 0.355], 0.056, 0.038); // Headlight lens
    disc(root, m.chrome, side, [0.76, 0.487], 0.028, 0.018); // Signal rim
    disc(root, m.taillight, side, [0.76, 0.487], 0.018, 0.024); // Signal lens

    // Side windows: the vent and door glass, then four along the back.
    drape(root, m.glass, side, flank, pane(-0.03, -0.14, 0.69, 0.875)); // Vent window
    drape(root, m.glass, side, flank, pane(-0.17, -0.47, 0.69, 0.875)); // Door window
    for (let i = 0; i < 4; i++) {
      const z = -0.57 - i * 0.37;
      drape(root, m.glass, side, flank, pane(z, z - 0.31, 0.69, 0.875)); // Side window
    }
    addBox(root, m.chrome, [0.02, 0.018, 0.08], [side * 0.513, 0.56, -0.5]); // Door handle

    // Tail: a small round lamp low on each corner.
    const lamp = addMesh(
      root,
      new THREE.CylinderGeometry(0.036, 0.036, 0.02, 14).rotateX(Math.PI / 2),
      m.taillight,
      side * 0.305,
      0.46,
      TAIL_Z - 0.006,
    );
    lamp.castShadow = false;
  }

  // Bumpers: wide chrome blades wrapping round the front and back corners.
  bumper(
    root,
    m.chrome,
    [
      [0.527, 0.02],
      [0.523, 0.1],
      [0.476, 0.195],
      [0.357, 0.25],
      [0.17, 0.272],
      [0, 0.278],
    ],
    1,
  ); // Front bumper
  bumper(
    root,
    m.chrome,
    [
      [0.518, -1.98],
      [0.51, -2.1],
      [0.459, -2.19],
      [0.357, -2.235],
      [0, -2.245],
    ],
    -1,
  ); // Rear bumper

  // Tail: the rear window, the engine lid with its seam and handle, and one exhaust.
  addBox(root, m.glass, [0.53, 0.175, 0.012], [0, 0.785, TAIL_Z - 0.002]); // Rear window
  addBox(root, m.black, [0.46, 0.225, 0.01], [0, 0.4, TAIL_Z]); // Engine lid seam
  addBox(root, m.body, [0.44, 0.205, 0.02], [0, 0.4, TAIL_Z]); // Engine lid
  addBox(root, m.chrome, [0.08, 0.02, 0.02], [0, 0.47, TAIL_Z - 0.014]); // Lid handle
  addMesh(
    root,
    new THREE.CylinderGeometry(0.025, 0.025, 0.12, 10).rotateX(Math.PI / 2),
    m.chrome,
    0.2,
    0.1,
    TAIL_Z + 0.01,
  ).castShadow = false; // Exhaust

  // Wheel wells: a dark block between each pair of wheels, so the openings are not see-through.
  for (const { z } of AXLES) addBox(root, m.black, [0.67, 0.3, 0.46], [0, 0.285, z]);

  addRoundel(root, paint.number, paint.body, 0.17, ROOF_TOP + 0.006, -1);
  const wheels = addWheels(root, AXLES);
  // Round domed hubcaps, turning with the wheels.
  for (const { mesh } of wheels) {
    const side = Math.sign(mesh.position.x);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.112, 0.03, 16).rotateZ((-side * Math.PI) / 2),
      m.chrome,
    );
    cap.position.x = side * 0.092;
    mesh.add(cap);
  }
  return { root, wheels, centerZ: -0.985 };
}
