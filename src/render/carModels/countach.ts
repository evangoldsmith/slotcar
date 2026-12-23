// Lamborghini Countach (LP5000 QV): one straight wedge from a knife-edge nose
// through a nearly flat windshield to a short roof, then a long engine deck to
// a chopped tail. Pop-ups closed, with slanted lamp units on the nose corners.
// Angular flares over every wheel, a black NACA duct in each door, air boxes
// behind the side glass and a swept wing on two stands. Five-hole rims.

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

type Point = readonly [number, number, number];

/** A body cross-section: half-width at the waist crease, the waist's height, then the shoulder and top. */
function section(
  z: number,
  halfWidth: number,
  waist: number,
  shoulderX: number,
  shoulderY: number,
  top: number,
): LoftSection {
  return {
    z,
    outline: [
      [halfWidth - 0.05, 0.1],
      [halfWidth - 0.015, 0.15],
      [halfWidth, waist],
      [shoulderX, shoulderY],
      [shoulderX - 0.14, top],
      [0, top],
    ],
  };
}

/** Lower body, nose to tail: the hood is one straight slope up to the windshield. */
const BODY: readonly LoftSection[] = [
  section(0.27, 0.56, 0.21, 0.53, 0.247, 0.247), // nose
  section(0.12, 0.61, 0.255, 0.56, 0.294, 0.281),
  section(-0.36, 0.635, 0.33, 0.59, 0.418, 0.392),
  section(-0.62, 0.635, 0.35, 0.6, 0.455, 0.45), // windshield base
  section(-1.14, 0.64, 0.365, 0.605, 0.48, 0.48),
  section(-1.55, 0.655, 0.385, 0.615, 0.52, 0.52),
  section(-1.84, 0.665, 0.4, 0.62, 0.54, 0.54),
  section(-2.16, 0.655, 0.4, 0.61, 0.54, 0.54),
  section(-2.28, 0.63, 0.39, 0.585, 0.52, 0.52), // tail
];

/** Cabin corners on the right side; the glass panels are inset from these. */
const SCREEN_BASE: Point = [0.555, 0.454, -0.62];
const ROOF_FRONT: Point = [0.4, 0.678, -1.14];
const ROOF_BACK: Point = [0.4, 0.678, -1.5];
const SILL_FRONT: Point = [0.6, 0.478, -1.14];
const SILL_BACK: Point = [0.6, 0.478, -1.5];

/** Cabin and engine cover in body color: roof, pillars and the deck sloping to the tail. */
const CABIN: readonly LoftSection[] = [
  {
    z: SCREEN_BASE[2],
    outline: [
      [SCREEN_BASE[0] + 0.03, 0.44],
      [SCREEN_BASE[0], SCREEN_BASE[1]],
      [0, SCREEN_BASE[1]],
    ],
  },
  {
    z: ROOF_FRONT[2],
    outline: [
      [SILL_FRONT[0], SILL_FRONT[1]],
      [ROOF_FRONT[0], ROOF_FRONT[1]],
      [0, ROOF_FRONT[1]],
    ],
  },
  {
    z: ROOF_BACK[2],
    outline: [
      [SILL_BACK[0], SILL_BACK[1]],
      [ROOF_BACK[0], ROOF_BACK[1]],
      [0, ROOF_BACK[1]],
    ],
  },
  {
    z: -1.62,
    outline: [
      [0.6, 0.525],
      [0.36, 0.63],
      [0, 0.63],
    ],
  },
  {
    z: -2.2,
    outline: [
      [0.5, 0.535],
      [0.34, 0.552],
      [0, 0.552],
    ],
  },
];

const AXLES: readonly Axle[] = [
  { halfTrack: 0.565, z: -0.36, radius: 0.19, width: 0.18 },
  { halfTrack: 0.555, z: -1.84, radius: 0.215, width: 0.27 },
];
const RIMS = { size: 0.74, spokes: 5, spokeWidth: 0.42 };
const ARCHES: readonly WheelArch[] = [
  { z: -0.36, y: 0.19, radius: 0.205 },
  { z: -1.84, y: 0.215, radius: 0.23 },
];
/** Each wheel's flare, front then rear: how far out it reaches, and how far it rises above the opening. */
const FLARES = [
  { outX: 0.672, rise: 0.035 },
  { outX: 0.712, rise: 0.085 },
] as const;

/** The body's surface at a z, from the two sections either side: x at a height on the flank, or y on the hood. */
function outlineAt(z: number): [number, number][] {
  const i = Math.max(
    1,
    BODY.findIndex((s) => s.z <= z),
  );
  const [a, b] = [BODY[i - 1], BODY[i]];
  const t = (z - a.z) / (b.z - a.z);
  return a.outline.map(([x, y], k) => [
    x + (b.outline[k][0] - x) * t,
    y + (b.outline[k][1] - y) * t,
  ]);
}
const flank = (z: number, y: number): Point => {
  const outline = outlineAt(z);
  const k = y > outline[2][1] ? 2 : 1;
  const [[x0, y0], [x1, y1]] = [outline[k], outline[k + 1]];
  return [x0 + ((x1 - x0) * (y - y0)) / (y1 - y0), y, z];
};
const hood = (x: number, z: number): Point => {
  const [, , , [shoulderX, shoulderY], [innerX, top]] = outlineAt(z);
  const t = Math.max(0, (x - innerX) / (shoulderX - innerX));
  return [x, top + (shoulderY - top) * t, z];
};

/** The same corners pulled toward their middle, leaving a border of the given share. */
const inset = (points: readonly Point[], share: number): Point[] => {
  const mid = [0, 1, 2].map((i) => points.reduce((sum, p) => sum + p[i], 0) / points.length);
  return points.map(
    (p) => [0, 1, 2].map((i) => p[i] + (mid[i] - p[i]) * share) as unknown as Point,
  );
};

/** Triangles as a geometry centered on its own middle, and that middle. */
function centered(triangles: readonly THREE.Vector3[]): [THREE.BufferGeometry, THREE.Vector3] {
  const geometry = new THREE.BufferGeometry().setFromPoints([...triangles]);
  const middle = new THREE.Box3().setFromPoints([...triangles]).getCenter(new THREE.Vector3());
  geometry.translate(-middle.x, -middle.y, -middle.z);
  geometry.computeVertexNormals();
  return [geometry, middle];
}

/** A thin flat panel with the given corners, mirrored to the left when `side` is -1. */
function panel(
  root: THREE.Group,
  material: THREE.Material,
  side: number,
  corners: readonly Point[],
  thickness = 0.008,
): THREE.Mesh {
  const points = corners.map(([x, y, z]) => new THREE.Vector3(side * x, y, z));
  const normal = new THREE.Vector3();
  points.forEach((p, i) => normal.add(p.clone().cross(points[(i + 1) % points.length])));
  normal.normalize().multiplyScalar(thickness);
  const front = points.map((p) => p.clone().add(normal));
  const back = points.map((p) => p.clone().sub(normal));
  const triangles: THREE.Vector3[] = [];
  points.forEach((_, i) => {
    const j = (i + 1) % points.length;
    if (i > 0 && j > 0) {
      triangles.push(front[0], front[i], front[j], back[0], back[j], back[i]);
    }
    triangles.push(back[i], back[j], front[j], back[i], front[j], front[i]);
  });
  const [geometry, at] = centered(triangles);
  return addMesh(root, geometry, material, at.x, at.y, at.z);
}

/** An angular wheel-arch flare: a flat lip around the opening, sloping back into the body. */
function flare(
  root: THREE.Group,
  material: THREE.Material,
  side: number,
  arch: WheelArch,
  { outX, rise }: { outX: number; rise: number },
): THREE.Mesh {
  const steps = 8;
  const ring = (radius: number, x: number, i: number) => {
    const angle = -0.32 + (i / steps) * (Math.PI + 0.64);
    return new THREE.Vector3(
      side * x,
      arch.y + Math.sin(angle) * radius,
      arch.z + Math.cos(angle) * radius,
    );
  };
  const rings: [number, number][] = [
    [arch.radius, outX - 0.12],
    [arch.radius, outX],
    [arch.radius + 0.02, outX],
    [arch.radius + rise, outX - 0.07],
    [arch.radius - 0.02, outX - 0.2],
  ];
  const triangles: THREE.Vector3[] = [];
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k + 1 < rings.length; k++) {
      const [a, b] = [ring(...rings[k], i), ring(...rings[k], i + 1)];
      const [c, d] = [ring(...rings[k + 1], i), ring(...rings[k + 1], i + 1)];
      if (side > 0) triangles.push(a, b, c, b, d, c);
      else triangles.push(a, c, b, b, c, d);
    }
  }
  const [geometry, at] = centered(triangles);
  return addMesh(root, geometry, material, at.x, at.y, at.z);
}

export function createCountachModel(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);
  const amber = new THREE.MeshBasicMaterial({ color: 0xff9a2e });

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.body, CABIN);

  // Windshield, set into the body-colored pillars.
  const screen: Point[] = [
    [0.5, 0.469, -0.65],
    [0.365, 0.669, -1.115],
    [-0.365, 0.669, -1.115],
    [-0.5, 0.469, -0.65],
  ];
  panel(root, m.glass, 1, screen);

  // Nose: bumper face with a deep lip spoiler below it, and the badge on the hood.
  addBox(root, m.body, [1.1, 0.05, 0.07], [0, 0.108, 0.25]); // Lip spoiler
  addBox(root, m.black, [1.08, 0.012, 0.02], [0, 0.143, 0.268]); // Bumper seam
  addBox(root, m.chrome, [0.035, 0.012, 0.045], [0, 0.262, 0.21]).rotation.x = 0.22; // Badge

  for (const side of [-1, 1]) {
    // Slanted lamp units on the nose corners: a black frame, an amber lens and a clear one.
    const lamp = (x0: number, x1: number, z0: number, z1: number): Point[] => [
      hood(x0, z0),
      hood(x1, z0 - 0.02),
      hood(x1 - 0.015, z1 - 0.02),
      hood(x0 - 0.015, z1),
    ];
    panel(root, m.black, side, lamp(0.27, 0.51, 0.215, 0.09), 0.006);
    const indicator = panel(root, amber, side, lamp(0.285, 0.385, 0.2, 0.105), 0.01);
    indicator.position.z += 0.015;
    indicator.rotation.y = side * -0.087;
    indicator.castShadow = false;
    const lens = panel(root, m.headlight, side, lamp(0.395, 0.495, 0.2, 0.105), 0.01);
    lens.rotation.set(0, side * -0.087, side * -0.087);
    lens.castShadow = false;

    // Bumper face: corner grille, driving lamp, and a duct in the lip under each.
    addBox(root, m.black, [0.2, 0.05, 0.02], [side * 0.43, 0.187, 0.268]); // Corner grille
    addBox(root, m.headlight, [0.1, 0.05, 0.02], [side * 0.25, 0.187, 0.27]).castShadow = false; // Driving lamp
    addBox(root, m.black, [0.17, 0.022, 0.02], [side * 0.43, 0.108, 0.281]); // Outer lip duct
    addBox(root, m.black, [0.12, 0.022, 0.02], [side * 0.23, 0.108, 0.281]); // Inner lip duct

    // Flares: angular lips over the front and rear wheels.
    ARCHES.forEach((arch, i) => flare(root, m.body, side, arch, FLARES[i]));

    // Side glass: a front triangle and the door window, split by a pillar.
    panel(root, m.glass, side, inset([SCREEN_BASE, SILL_FRONT, ROOF_FRONT], 0.16));
    panel(root, m.glass, side, [
      [0.58, 0.498, -1.16],
      [0.548, 0.53, -1.5],
      [0.42, 0.658, -1.41],
      [0.42, 0.658, -1.16],
    ]);

    // NACA duct: a black wedge sunk in the door, widening toward the rear.
    panel(root, m.black, side, [
      flank(-1.06, 0.405),
      flank(-1.4, 0.392),
      flank(-1.47, 0.42),
      flank(-1.47, 0.505),
      flank(-1.36, 0.49),
      flank(-1.26, 0.43),
    ]);

    // Air box: a body-colored scoop behind the side glass, black and open toward the front and side.
    panel(
      root,
      m.body,
      side,
      [
        [0.42, 0.672, -1.52],
        [0.565, 0.635, -1.55],
        [0.585, 0.55, -1.98],
        [0.42, 0.565, -1.98],
      ],
      0.014,
    );
    panel(root, m.black, side, [
      [0.572, 0.625, -1.56],
      [0.612, 0.525, -1.56],
      [0.6, 0.54, -1.94],
    ]);
    panel(root, m.black, side, [
      [0.42, 0.66, -1.535],
      [0.42, 0.53, -1.535],
      [0.6, 0.53, -1.55],
      [0.56, 0.628, -1.55],
    ]);

    // Side details: door mirror on its stalk, marker lamps, the sill and its slats.
    addBox(root, m.black, [0.1, 0.012, 0.025], [side * 0.62, 0.485, -0.9]); // Mirror stalk
    addBox(root, m.black, [0.085, 0.06, 0.06], [side * 0.68, 0.515, -0.9]); // Mirror
    panel(root, amber, side, [
      flank(0.02, 0.24),
      flank(-0.05, 0.245),
      flank(-0.05, 0.268),
      flank(0.02, 0.263),
    ]).castShadow = false;
    addBox(root, m.accent, [0.03, 0.045, 1.02], [side * 0.645, 0.115, -1.09]); // Sill
    for (let i = 0; i < 3; i++) {
      const y = 0.2 + i * 0.035;
      panel(
        root,
        m.black,
        side,
        [flank(-1.4, y), flank(-1.55, y), flank(-1.55, y + 0.014), flank(-1.4, y + 0.014)],
        0.004,
      );
    }

    // Taillights: a slanted cluster each side, amber at the outer end, then red, then clear.
    const tail = (x0: number, x1: number): Point[] => [
      [x0, 0.355, -2.29],
      [x0, 0.44, -2.29],
      [x1, 0.44, -2.29],
      [x1 - 0.02, 0.355, -2.29],
    ];
    panel(root, amber, side, tail(0.46, 0.55)).castShadow = false;
    panel(root, m.taillight, side, tail(0.31, 0.45)).castShadow = false;
    panel(root, m.headlight, side, tail(0.25, 0.3)).castShadow = false;

    // Wing: two swept halves meeting in the middle, a stand under each and a small endplate.
    panel(
      root,
      m.body,
      side,
      [
        [0, 0.785, -2.0],
        [0.6, 0.795, -2.1],
        [0.6, 0.812, -2.36],
        [0, 0.812, -2.25],
      ],
      0.014,
    );
    panel(
      root,
      m.body,
      side,
      [
        [0.35, 0.53, -1.98],
        [0.35, 0.53, -2.14],
        [0.38, 0.795, -2.27],
        [0.38, 0.785, -2.1],
      ],
      0.018,
    );
    addBox(root, m.body, [0.02, 0.055, 0.27], [side * 0.605, 0.805, -2.23]); // Endplate
  }

  // Engine cover: black louvers down the middle of the deck.
  for (let i = 0; i < 5; i++) {
    const z = -1.68 - i * 0.075;
    const y = 0.63 - ((-1.62 - z) / 0.58) * 0.078;
    addBox(root, m.black, [0.44, 0.012, 0.04], [0, y + 0.004, z]).rotation.x = -0.134;
  }

  // Tail: a black panel across the back, a body-colored bumper, valance and four exhausts.
  addBox(root, m.black, [1.14, 0.12, 0.02], [0, 0.4, -2.278]); // Tail panel
  addBox(root, m.body, [1.2, 0.07, 0.07], [0, 0.275, -2.285]); // Rear bumper
  addBox(root, m.black, [1.0, 0.09, 0.03], [0, 0.17, -2.28]); // Rear valance
  for (const x of [-0.14, -0.06, 0.06, 0.14]) {
    const tip = addMesh(
      root,
      new THREE.CylinderGeometry(0.028, 0.028, 0.09, 10).rotateX(Math.PI / 2),
      m.chrome,
      x,
      0.165,
      -2.31,
    );
    tip.castShadow = false;
  }

  addRoundel(root, paint.number, paint.accent, 0.14, ROOF_BACK[1] + 0.005, -1.32);
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -1.01 };
}
