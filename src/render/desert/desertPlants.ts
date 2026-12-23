// The desert's plants and litter as shapes to make copies of: ribbed saguaro
// trunks and arms, prickly pears, barrel cacti, agaves, ocotillos and
// Joshua trees, tumbleweeds, and a bleached cow skull.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { shapeOf, type ShapePiece } from '../scenery/shapes';

const DARK = 0x2f6b41;
const LIGHT = 0x6aa862;
const BLOOM = 0xe0508a;

/** A ribbed column: a star-shaped section, closed with a dome. */
function column(radius: number, height: number, ribs = 9): THREE.BufferGeometry {
  const positions: number[] = [];
  const sides = ribs * 2;
  const rows = [
    [0, 0.86],
    [0.3, 1],
    [0.75, 1],
    [0.92, 0.86],
    [0.985, 0.52],
    [1, 0.02],
  ];
  const point = (row: number, k: number) => {
    const [t, wide] = rows[row];
    const angle = (k / sides) * Math.PI * 2;
    const reach = radius * wide * (k % 2 ? 0.8 : 1.06);
    return [Math.cos(angle) * reach, t * height, Math.sin(angle) * reach];
  };
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let k = 0; k < sides; k++) {
      const [a, b, c, d] = [point(r, k), point(r, k + 1), point(r + 1, k + 1), point(r + 1, k)];
      positions.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

const blooms = (y: number, radius: number, count: number): ShapePiece[] =>
  Array.from({ length: count }, (_, k) => ({
    geometry: new THREE.ConeGeometry(0.09, 0.13, 5),
    color: BLOOM,
    top: 0xf2d6c0,
    at: [Math.cos(k * 2.1) * radius, y, Math.sin(k * 2.1) * radius] as const,
    turn: [Math.sin(k * 2.1) * 0.5, 0, -Math.cos(k * 2.1) * 0.5] as const,
  }));

/** 3.7 tall, standing at its foot. */
export const saguaroTrunk = () =>
  shapeOf([{ geometry: column(0.4, 3.74, 10), color: DARK, top: LIGHT }, ...blooms(3.72, 0.16, 4)]);

/** An arm out along +x from the trunk's middle at height 0, bending up. */
export const saguaroArm = () =>
  shapeOf([
    {
      geometry: column(0.25, 0.75, 7),
      color: DARK,
      top: 0x4a8a52,
      at: [0.2, 0, 0],
      turn: [0, 0, -Math.PI / 2 + 0.12],
    },
    { geometry: column(0.27, 1.5, 7), color: DARK, top: LIGHT, at: [0.94, -0.08, 0] },
    ...blooms(1.42, 0.1, 3).map((piece) => ({
      ...piece,
      at: [(piece.at?.[0] ?? 0) + 0.94, 1.42, piece.at?.[2] ?? 0] as const,
    })),
  ]);

export function pricklyPear(): THREE.BufferGeometry {
  const random = createRng(521);
  const pieces: ShapePiece[] = [];
  const pad = (
    x: number,
    y: number,
    z: number,
    size: number,
    lean: number,
    turn: number,
    depth: number,
  ) => {
    pieces.push({
      geometry: new THREE.SphereGeometry(0.34, 9, 6),
      color: 0x3f7f4c,
      top: 0x7cb068,
      at: [x, y + size * 0.36, z],
      turn: [0, turn, lean],
      scale: [size * 0.86, size * 1.15, size * 0.26],
    });
    const top = y + size * 0.72;
    const tx = x - Math.sin(lean) * size * 0.4 * Math.cos(turn);
    const tz = z + Math.sin(lean) * size * 0.4 * Math.sin(turn);
    if (depth === 0) {
      for (const side of [-0.1, 0.1]) {
        pieces.push({
          geometry: new THREE.SphereGeometry(0.055, 5, 4),
          color: 0xc23a5c,
          at: [tx + side * size, top + 0.04, tz],
        });
      }
      return;
    }
    for (const side of [-1, 1])
      pad(
        tx + side * 0.14,
        top - 0.06,
        tz,
        size * 0.8,
        -side * (0.35 + random() * 0.3),
        turn + random(),
        depth - 1,
      );
  };
  pad(0, 0, 0, 1, 0.1, 0.3, 2);
  pad(0.3, 0, 0.2, 0.85, -0.4, 1.4, 1);
  return shapeOf(pieces);
}

export const barrelCactus = () =>
  shapeOf([
    { geometry: column(0.42, 0.72, 10), color: 0x3a7a46, top: 0x82ad5e },
    ...Array.from({ length: 7 }, (_, k) => ({
      geometry: new THREE.ConeGeometry(0.07, 0.13, 5),
      color: 0xe08a2c,
      top: 0xf0c04a,
      at: [Math.cos(k * 0.9) * 0.2, 0.74, Math.sin(k * 0.9) * 0.2] as const,
    })),
  ]);

export const agave = () =>
  shapeOf([
    ...Array.from({ length: 15 }, (_, k): ShapePiece => {
      const around = k * 2.4;
      const lean = 0.35 + (k / 15) * 0.85;
      return {
        geometry: new THREE.ConeGeometry(0.085, 0.85, 4),
        color: 0x4d7f6d,
        top: 0x9cc0a0,
        at: [
          Math.cos(around) * 0.33 * Math.sin(lean),
          0.36 * Math.cos(lean) + 0.03,
          Math.sin(around) * 0.33 * Math.sin(lean),
        ],
        turn: [Math.sin(around) * lean, 0, -Math.cos(around) * lean],
        scale: [1, 1, 1],
      };
    }),
    {
      geometry: new THREE.CylinderGeometry(0.025, 0.035, 1.9, 5),
      color: 0x8a8a4c,
      at: [0, 1.0, 0],
    },
    ...Array.from({ length: 5 }, (_, k): ShapePiece => ({
      geometry: new THREE.IcosahedronGeometry(0.13 - k * 0.014, 0),
      color: 0xc9a83a,
      top: 0xe6cf6a,
      at: [Math.cos(k * 2) * 0.12, 1.5 + k * 0.11, Math.sin(k * 2) * 0.12],
      scale: [1.3, 0.6, 1.3],
    })),
  ]);

export const ocotillo = () =>
  shapeOf(
    Array.from({ length: 11 }, (_, k): ShapePiece[] => {
      const around = k * 0.571;
      const lean = 0.16 + (k % 4) * 0.09;
      const height = 1.9 + (k % 3) * 0.35;
      const tip = [
        Math.cos(around) * Math.sin(lean) * height,
        Math.cos(lean) * height,
        Math.sin(around) * Math.sin(lean) * height,
      ] as const;
      return [
        {
          geometry: new THREE.CylinderGeometry(0.018, 0.035, height, 4, 1, true),
          color: 0x6e6a44,
          top: 0x6f9450,
          at: [tip[0] / 2, tip[1] / 2, tip[2] / 2],
          turn: [Math.sin(around) * lean, 0, -Math.cos(around) * lean],
        },
        {
          geometry: new THREE.ConeGeometry(0.055, 0.28, 5),
          color: 0xd0402f,
          top: 0xf0703a,
          at: tip,
        },
      ];
    }).flat(),
  );

export function joshuaTree(): THREE.BufferGeometry {
  const pieces: ShapePiece[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const limb = (
    from: THREE.Vector3,
    along: THREE.Vector3,
    length: number,
    radius: number,
    depth: number,
    spin: number,
  ) => {
    const to = from.clone().addScaledVector(along, length);
    const e = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(up, along),
    );
    const middle = from.clone().add(to).multiplyScalar(0.5);
    pieces.push({
      geometry: new THREE.CylinderGeometry(radius * 0.85, radius, length * 1.06, 6),
      color: 0x6b4f35,
      top: 0x8f6f4a,
      at: [middle.x, middle.y, middle.z],
      turn: [e.x, e.y, e.z],
      rough: 0.03,
    });
    if (depth === 0) {
      for (let k = 0; k < 9; k++) {
        const around = k * 2.4;
        const lean = 0.3 + (k / 9) * 1.3;
        pieces.push({
          geometry: new THREE.ConeGeometry(0.06, 0.5, 4),
          color: 0x4d7440,
          top: 0x9db36a,
          at: [
            to.x + Math.cos(around) * Math.sin(lean) * 0.2,
            to.y + Math.cos(lean) * 0.2,
            to.z + Math.sin(around) * Math.sin(lean) * 0.2,
          ],
          turn: [Math.sin(around) * lean, 0, -Math.cos(around) * lean],
        });
      }
      return;
    }
    const forks = depth === 2 ? 3 : 2;
    for (let k = 0; k < forks; k++) {
      const around = spin + (k / forks) * Math.PI * 2;
      limb(
        to,
        along
          .clone()
          .add(new THREE.Vector3(Math.cos(around) * 0.85, 0.35, Math.sin(around) * 0.85))
          .normalize(),
        length * 0.55,
        radius * 0.72,
        depth - 1,
        spin + 1.1,
      );
    }
  };
  limb(
    new THREE.Vector3(0, -0.1, 0),
    new THREE.Vector3(0.08, 1, 0.03).normalize(),
    1.5,
    0.2,
    2,
    0.4,
  );
  return shapeOf(pieces);
}

/** A ball of dry twigs: rings tilted every way. */
export const tumbleweed = () =>
  shapeOf(
    Array.from({ length: 11 }, (_, k): ShapePiece => ({
      geometry: new THREE.TorusGeometry(0.5 - (k % 4) * 0.07, 0.016, 3, 11),
      color: k % 2 ? 0x8a6538 : 0xb58d55,
      turn: [k * 0.9, k * 1.7, k * 0.4],
      rough: 0.05,
    })),
  );

export const cowSkull = () =>
  shapeOf([
    {
      geometry: new THREE.BoxGeometry(0.34, 0.24, 0.36),
      color: 0xc9bfa6,
      top: 0xdcd4c0,
      at: [0, 0.16, 0.1],
    },
    {
      geometry: new THREE.CylinderGeometry(0.07, 0.15, 0.44, 5),
      color: 0xc9bfa6,
      at: [0, 0.12, -0.26],
      turn: [-Math.PI / 2, 0, 0],
    },
    ...[-1, 1].flatMap((side): ShapePiece[] => [
      {
        geometry: new THREE.ConeGeometry(0.05, 0.46, 5),
        color: 0xb9ad92,
        top: 0x6b5f4c,
        at: [side * 0.36, 0.26, 0.16],
        turn: [0, 0, side * -1.25],
      },
      {
        geometry: new THREE.BoxGeometry(0.09, 0.08, 0.05),
        color: 0x2c2520,
        at: [side * 0.1, 0.18, -0.09],
      },
    ]),
  ]);
