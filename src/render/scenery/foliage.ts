// Growing things, each a few shapes that instanced copies are made from:
// layered pines, leafy round trees, birches, bushes, tufts of grass,
// flowers, ferns, logs, stumps, mushrooms and stones. Colors are baked into
// each shape and tinted a little per copy, so no two trees look the same.

import * as THREE from 'three';
import { createRng, type Rng } from '../../sim/rng';
import { shapeOf, type ShapePiece } from './shapes';

const TRUNK = 0x7a5136;
const TRUNK_TOP = 0x93683f;

function pine(
  tiers: number,
  lean: number,
  dark: number,
  light: number,
  snow = 0,
): THREE.BufferGeometry {
  const pieces: ShapePiece[] = [
    {
      geometry: new THREE.CylinderGeometry(0.16, 0.3, 1.5, 6, 1, true),
      color: TRUNK,
      top: TRUNK_TOP,
      at: [0, 0.6, 0],
    },
  ];
  for (let k = 0; k < tiers; k++) {
    const t = k / Math.max(1, tiers - 1);
    const radius = 1.7 - t * 1.05;
    const height = 1.75 - t * 0.35;
    const y = 1.45 + k * (2.5 / tiers);
    pieces.push({
      geometry: new THREE.ConeGeometry(radius, height, 8, 1, false),
      color: dark,
      top: light,
      at: [lean * k * 0.12, y + height * 0.18, lean * k * 0.07],
      turn: [0, k * 0.7, 0],
      rough: 0.16,
    });
    if (snow > 0 && t >= 1 - snow) {
      pieces.push({
        geometry: new THREE.ConeGeometry(radius * 0.66, height * 0.62, 8, 1, true),
        color: 0xc7d2df,
        top: 0xd9dfe6,
        at: [lean * k * 0.12, y + height * 0.4, lean * k * 0.07],
        turn: [0, k * 0.7, 0],
        rough: 0.1,
      });
    }
  }
  return shapeOf(pieces);
}

function leafy(blobs: number, seed: number, dark: number, light: number): THREE.BufferGeometry {
  const random = createRng(seed);
  const pieces: ShapePiece[] = [
    {
      geometry: new THREE.CylinderGeometry(0.17, 0.32, 1.9, 6, 1, true),
      color: TRUNK,
      top: TRUNK_TOP,
      at: [0, 0.75, 0],
    },
    {
      geometry: new THREE.IcosahedronGeometry(1.25, 1),
      color: dark,
      top: light,
      at: [0, 2.75, 0],
      scale: [1, 0.92, 1],
      rough: 0.22,
    },
  ];
  for (let k = 0; k < blobs; k++) {
    const around = (k / blobs) * Math.PI * 2 + random() * 0.6;
    const size = 0.68 + random() * 0.3;
    pieces.push({
      geometry: new THREE.IcosahedronGeometry(size * 1.08, k === 0 ? 1 : 0),
      color: dark,
      top: light,
      at: [Math.cos(around) * 0.92, 2.2 + random() * 1.15, Math.sin(around) * 0.92],
      rough: 0.16,
    });
  }
  return shapeOf(pieces);
}

function birch(seed: number): THREE.BufferGeometry {
  const random = createRng(seed);
  const pieces: ShapePiece[] = [
    {
      geometry: new THREE.CylinderGeometry(0.09, 0.15, 3, 6, 1, true),
      color: 0xc4c3bb,
      top: 0xd2d1ca,
      at: [0, 1.4, 0],
    },
  ];
  for (let k = 0; k < 5; k++) {
    pieces.push({
      geometry: new THREE.BoxGeometry(0.2, 0.06, 0.2),
      color: 0x3a3a3c,
      at: [0.02, 0.4 + k * 0.42, 0.02],
      turn: [0, k, 0],
      scale: [1 + (4 - k) * 0.1, 1, 1 + (4 - k) * 0.1],
    });
  }
  for (let k = 0; k < 5; k++) {
    const around = k * 1.3;
    pieces.push({
      geometry: new THREE.IcosahedronGeometry(0.62 + random() * 0.25, k === 0 ? 1 : 0),
      color: 0x6f9a3c,
      top: 0x9dbd55,
      at: [
        k === 0 ? 0 : Math.cos(around) * 0.5,
        2.3 + k * 0.38,
        k === 0 ? 0 : Math.sin(around) * 0.5,
      ],
      scale: [1, 1.15, 1],
      rough: 0.14,
    });
  }
  return shapeOf(pieces);
}

/** A few blades fanned out from one foot, as thin triangles. */
function tuft(blades: number, seed: number, height: number, dark: number, light: number) {
  const random = createRng(seed);
  const positions: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const foot = new THREE.Color(dark);
  const tip = new THREE.Color(light);
  for (let k = 0; k < blades; k++) {
    const around = (k / blades) * Math.PI * 2 + random();
    const out = 0.05 + random() * 0.12;
    const x = Math.cos(around) * out;
    const z = Math.sin(around) * out;
    const h = height * (0.6 + random() * 0.6);
    const lean = 0.06 + random() * 0.15;
    const wide = 0.018 + random() * 0.018;
    const px = -Math.sin(around) * wide;
    const pz = Math.cos(around) * wide;
    positions.push(x - px, 0, z - pz, x + px, 0, z + pz);
    positions.push(x + Math.cos(around) * lean, h, z + Math.sin(around) * lean);
    for (const c of [foot, foot, tip]) colors.push(c.r, c.g, c.b);
    // Lit like the ground it grows from, so it never turns black.
    for (let n = 0; n < 3; n++) normals.push(0, 1, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function flowers(petal: number, heart: number, seed: number): THREE.BufferGeometry {
  const random = createRng(seed);
  const pieces: ShapePiece[] = [];
  for (let k = 0; k < 5; k++) {
    const x = (random() - 0.5) * 0.7;
    const z = (random() - 0.5) * 0.7;
    const h = 0.2 + random() * 0.18;
    pieces.push(
      {
        geometry: new THREE.CylinderGeometry(0.012, 0.012, h, 3, 1, true),
        color: 0x4c7a35,
        at: [x, h / 2, z],
      },
      // The bloom is a flat cone, its heart at the tip.
      {
        geometry: new THREE.ConeGeometry(0.1, 0.045, 6, 1, true),
        color: petal,
        top: heart,
        at: [x, h, z],
        turn: [(random() - 0.5) * 0.5, 0, (random() - 0.5) * 0.5],
      },
    );
  }
  return shapeOf(pieces);
}

function bush(seed: number, dark: number, light: number, berries?: number): THREE.BufferGeometry {
  const random = createRng(seed);
  const pieces: ShapePiece[] = [];
  for (let k = 0; k < 4; k++) {
    const around = k * 1.7;
    const size = 0.42 + random() * 0.22;
    pieces.push({
      geometry: new THREE.IcosahedronGeometry(size, k === 0 ? 1 : 0),
      color: dark,
      top: light,
      at: [Math.cos(around) * 0.36, size * 0.7, Math.sin(around) * 0.36],
      scale: [1, 0.86, 1],
      rough: 0.1,
    });
  }
  if (berries !== undefined) {
    for (let k = 0; k < 9; k++) {
      const around = random() * Math.PI * 2;
      pieces.push({
        geometry: new THREE.TetrahedronGeometry(0.06),
        color: berries,
        at: [Math.cos(around) * 0.68, 0.3 + random() * 0.45, Math.sin(around) * 0.68],
      });
    }
  }
  return shapeOf(pieces);
}

function stone(seed: number, color: number, top: number): THREE.BufferGeometry {
  return shapeOf([
    {
      geometry: new THREE.IcosahedronGeometry(0.5, 1),
      color,
      top,
      at: [0, 0.16, 0],
      turn: [seed, seed * 2, 0],
      scale: [1.15, 0.72, 0.95],
      rough: 0.2,
    },
  ]);
}

const log = () =>
  shapeOf([
    {
      geometry: new THREE.CylinderGeometry(0.24, 0.27, 2.2, 8),
      color: 0x77543a,
      top: 0x8d6a4b,
      at: [0, 0.22, 0],
      turn: [0, 0, Math.PI / 2],
      rough: 0.04,
    },
    {
      geometry: new THREE.CylinderGeometry(0.2, 0.2, 0.02, 8),
      color: 0xc09a68,
      at: [1.11, 0.22, 0],
      turn: [0, 0, Math.PI / 2],
    },
    {
      geometry: new THREE.CylinderGeometry(0.2, 0.2, 0.02, 8),
      color: 0xc09a68,
      at: [-1.11, 0.22, 0],
      turn: [0, 0, Math.PI / 2],
    },
    {
      geometry: new THREE.CylinderGeometry(0.06, 0.09, 0.5, 5),
      color: 0x77543a,
      at: [0.3, 0.5, 0.05],
      turn: [0.4, 0, 0.3],
    },
    {
      geometry: new THREE.IcosahedronGeometry(0.26, 0),
      color: 0x5c7f3d,
      at: [-0.4, 0.4, 0.02],
      scale: [1.6, 0.3, 0.8],
    },
  ]);

const stump = () =>
  shapeOf([
    {
      geometry: new THREE.CylinderGeometry(0.3, 0.42, 0.5, 8),
      color: 0x6d4b33,
      top: 0x8a6646,
      at: [0, 0.22, 0],
      rough: 0.05,
    },
    {
      geometry: new THREE.CylinderGeometry(0.27, 0.27, 0.03, 8),
      color: 0xc09a68,
      at: [0, 0.48, 0],
    },
  ]);

const mushrooms = () =>
  shapeOf(
    [
      [0, 0, 1],
      [0.22, 0.1, 0.7],
      [-0.12, 0.2, 0.55],
    ].flatMap(([x, z, size]): ShapePiece[] => [
      {
        geometry: new THREE.CylinderGeometry(0.04, 0.05, 0.2, 5),
        color: 0xd8d2c2,
        at: [x, 0.1 * size, z],
        scale: size,
      },
      {
        geometry: new THREE.ConeGeometry(0.15, 0.13, 7),
        color: 0xc23a2c,
        top: 0xd9563f,
        at: [x, 0.24 * size, z],
        scale: size,
      },
      {
        geometry: new THREE.BoxGeometry(0.03, 0.02, 0.03),
        color: 0xe8e4da,
        at: [x + 0.06 * size, 0.25 * size, z + 0.04 * size],
      },
    ]),
  );

const fern = () =>
  shapeOf(
    Array.from({ length: 7 }, (_, k): ShapePiece => {
      const around = (k / 7) * Math.PI * 2;
      return {
        geometry: new THREE.ConeGeometry(0.09, 0.72, 3, 1),
        color: 0x39702f,
        top: 0x6ea045,
        at: [Math.cos(around) * 0.26, 0.24, Math.sin(around) * 0.26],
        turn: [Math.sin(around) * 0.95, 0, -Math.cos(around) * 0.95],
        scale: [1, 1, 0.4],
      };
    }),
  );

/** Every plant shape, made when first asked for and kept for the visit. */
export type PlantKind =
  | 'pineA'
  | 'pineB'
  | 'pineTall'
  | 'pineSnow'
  | 'oakA'
  | 'oakB'
  | 'birch'
  | 'bush'
  | 'berryBush'
  | 'flowerBush'
  | 'dryBush'
  | 'tuft'
  | 'tallTuft'
  | 'dryTuft'
  | 'daisies'
  | 'poppies'
  | 'bluebells'
  | 'buttercups'
  | 'stone'
  | 'stoneB'
  | 'redStone'
  | 'log'
  | 'stump'
  | 'mushrooms'
  | 'fern';

const MAKERS: Record<PlantKind, () => THREE.BufferGeometry> = {
  pineA: () => pine(3, 0, 0x28633a, 0x4f9450),
  pineB: () => pine(4, 0.5, 0x235a38, 0x478a4c),
  pineTall: () => pine(5, -0.3, 0x215436, 0x438350),
  pineSnow: () => pine(4, 0.2, 0x2a5f42, 0x4b8557, 0.7),
  oakA: () => leafy(5, 3, 0x33713a, 0x72ad4e),
  oakB: () => leafy(6, 8, 0x3b7a37, 0x86b651),
  birch: () => birch(5),
  bush: () => bush(11, 0x2f6b36, 0x68a14b),
  berryBush: () => bush(13, 0x2f6b36, 0x68a14b, 0xc8352c),
  flowerBush: () => bush(17, 0x33713a, 0x76a852, 0xe58bb0),
  dryBush: () =>
    shapeOf(
      Array.from({ length: 19 }, (_, k): ShapePiece => {
        const around = k * 2.4;
        const lean = 0.25 + (k / 19) * 1.05;
        const height = 0.85 + (k % 3) * 0.14;
        return {
          geometry: new THREE.ConeGeometry(0.075, height, 3, 1, true),
          color: 0x6b5a34,
          top: k % 3 ? 0xa8a05c : 0x86944e,
          at: [
            Math.cos(around) * Math.sin(lean) * height * 0.5,
            Math.cos(lean) * height * 0.5,
            Math.sin(around) * Math.sin(lean) * height * 0.5,
          ],
          turn: [Math.sin(around) * lean, 0, -Math.cos(around) * lean],
        };
      }),
    ),
  tuft: () => tuft(7, 21, 0.2, 0x588a3c, 0x93bd55),
  tallTuft: () => tuft(9, 23, 0.36, 0x568539, 0xa9bd62),
  dryTuft: () => tuft(9, 25, 0.34, 0x927a48, 0xc6ae70),
  daisies: () => flowers(0xdcdcd4, 0xd6a72a, 31),
  poppies: () => flowers(0xd0402f, 0x2b2420, 37),
  bluebells: () => flowers(0x6a72cf, 0xc9c6e8, 41),
  buttercups: () => flowers(0xe0b32c, 0xb8871c, 43),
  stone: () => stone(1.3, 0x6e747b, 0x9aa0a6),
  stoneB: () => stone(2.7, 0x7b7871, 0xa4a097),
  redStone: () => stone(4.1, 0x9b5233, 0xc98457),
  log,
  stump,
  mushrooms,
  fern,
};

const made = new Map<PlantKind, THREE.BufferGeometry>();

export function plant(kind: PlantKind): THREE.BufferGeometry {
  let shape = made.get(kind);
  if (!shape) {
    shape = MAKERS[kind]();
    made.set(kind, shape);
  }
  return shape;
}

/** A tint near white: a little lighter or darker, warmer or cooler. */
export function leafTint(random: Rng, spread = 0.16): THREE.Color {
  const shade = 1 - spread / 2 + random() * spread;
  const warm = (random() - 0.5) * spread;
  return new THREE.Color(shade * (1 + warm), shade, shade * (1 - warm));
}
