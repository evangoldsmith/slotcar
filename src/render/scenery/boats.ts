// Boats: hulls lofted from a row of cross-sections, with decks, cabins,
// masts and rails. Yachts, sailing boats, open motorboats and little fishing
// boats, each one shape that copies are made from. Bows point along local +x
// and the waterline is at 0.

import * as THREE from 'three';
import { shapeOf, type ShapePiece } from './shapes';

/** Cross-sections along a hull. */
const SECTIONS = 9;

interface Hull {
  length: number;
  width: number;
  /** Height of the deck's edge over the water amidships, and how much it rises at the bow, units. */
  side: number;
  sheer: number;
  depth: number;
}

/** Half the hull's width, its deck height and its foot at a share of the way from stern to bow. */
function section(hull: Hull, t: number) {
  const taper = t < 0.55 ? 0.9 + t * 0.18 : 1 - ((t - 0.55) / 0.45) ** 1.9;
  return {
    x: (t - 0.5) * hull.length,
    half: (hull.width / 2) * Math.max(0.02, taper),
    deck: hull.side + hull.sheer * t * t,
    foot: -hull.depth * (1 - Math.max(0, (t - 0.7) / 0.3) ** 2),
  };
}

/** The hull's skin between two heights (0 at the foot, 1 at the deck), `proud` of it. */
function skin(hull: Hull, from: number, to: number, proud = 0): THREE.BufferGeometry {
  const positions: number[] = [];
  const point = (t: number, h: number, side: number) => {
    const { x, half, deck, foot } = section(hull, t);
    // Flared: narrower toward the foot.
    const wide = half * (0.62 + 0.38 * h ** 0.6) + proud;
    return [
      x + (t === 1 ? h * hull.length * 0.03 + proud : 0),
      foot + (deck - foot) * h,
      side * wide,
    ];
  };
  const quad = (a: number[], b: number[], c: number[], d: number[]) =>
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let k = 0; k < SECTIONS; k++) {
    const [t0, t1] = [k / SECTIONS, (k + 1) / SECTIONS];
    quad(point(t0, from, 1), point(t1, from, 1), point(t1, to, 1), point(t0, to, 1));
    quad(point(t1, from, -1), point(t0, from, -1), point(t0, to, -1), point(t1, to, -1));
  }
  quad(point(0, from, -1), point(0, from, 1), point(0, to, 1), point(0, to, -1));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

/** The deck, `drop` below the hull's edge and `inset` in from it. */
function deck(hull: Hull, drop: number, inset: number, from = 0, to = 1): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let k = 0; k < SECTIONS; k++) {
    const a = section(hull, from + ((to - from) * k) / SECTIONS);
    const b = section(hull, from + ((to - from) * (k + 1)) / SECTIONS);
    const [ha, hb] = [Math.max(0.01, a.half - inset), Math.max(0.01, b.half - inset)];
    const [ya, yb] = [a.deck - drop, b.deck - drop];
    positions.push(a.x, ya, ha, b.x, yb, hb, b.x, yb, -hb, a.x, ya, ha, b.x, yb, -hb, a.x, ya, -ha);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const pole = (radius: number, height: number) =>
  new THREE.CylinderGeometry(radius, radius, height, 5);
const TEAK = 0xa87a4c;
const GLASS = 0x2a3d4f;
const WHITE = 0xd6d6d0;
const BRIGHT = 0xe6e6e0;
const STEEL = 0xaeb6c0;

function hullPieces(hull: Hull, side: number, band: number, foot: number): ShapePiece[] {
  return [
    { geometry: skin(hull, 0, 0.42), color: foot },
    { geometry: skin(hull, 0.42, 0.52, 0.01), color: band },
    { geometry: skin(hull, 0.52, 1), color: side, top: side },
    { geometry: skin(hull, 0.94, 1.03, 0.025), color: TEAK },
  ];
}

/** Rails with posts along both edges of the deck. */
function rails(hull: Hull, from: number, to: number, height: number): ShapePiece[] {
  const pieces: ShapePiece[] = [];
  const count = 6;
  for (const side of [-1, 1]) {
    for (let k = 0; k <= count; k++) {
      const a = section(hull, from + ((to - from) * k) / count);
      pieces.push({
        geometry: pole(0.014, height),
        color: STEEL,
        at: [a.x, a.deck + height / 2, side * Math.max(0, a.half - 0.05)],
      });
      if (k === count) continue;
      const b = section(hull, from + ((to - from) * (k + 1)) / count);
      const [za, zb] = [side * Math.max(0, a.half - 0.05), side * Math.max(0, b.half - 0.05)];
      const length = Math.hypot(b.x - a.x, zb - za);
      pieces.push({
        geometry: box(length, 0.022, 0.022),
        color: STEEL,
        at: [(a.x + b.x) / 2, (a.deck + b.deck) / 2 + height, (za + zb) / 2],
        turn: [0, -Math.atan2(zb - za, b.x - a.x), Math.atan2(b.deck - a.deck, length)],
      });
    }
  }
  return pieces;
}

export const YACHT_HULL: Hull = { length: 5.2, width: 1.7, side: 0.62, sheer: 0.42, depth: 0.4 };

/** A motor yacht: two decks, dark windows, a radar arch and sun pads. */
export function yachtShape(): THREE.BufferGeometry {
  const hull = YACHT_HULL;
  return shapeOf([
    ...hullPieces(hull, WHITE, 0x2f6fd0, 0x22314a),
    { geometry: deck(hull, 0.05, 0.03), color: TEAK },
    { geometry: box(2.5, 0.5, 1.2), color: WHITE, top: BRIGHT, at: [-0.15, 0.9, 0] },
    { geometry: box(2.54, 0.2, 1.23), color: GLASS, at: [-0.15, 0.95, 0] },
    { geometry: box(0.7, 0.42, 1.12), color: GLASS, at: [1.12, 0.86, 0], turn: [0, 0, 0.62] },
    { geometry: box(2.9, 0.07, 1.36), color: BRIGHT, at: [-0.3, 1.18, 0] },
    { geometry: box(1.35, 0.34, 0.98), color: WHITE, top: BRIGHT, at: [-0.1, 1.37, 0] },
    { geometry: box(1.37, 0.15, 1.0), color: GLASS, at: [-0.08, 1.41, 0] },
    { geometry: box(1.6, 0.05, 1.12), color: BRIGHT, at: [-0.2, 1.57, 0] },
    ...[-0.46, 0.46].map((z) => ({
      geometry: box(0.09, 0.42, 0.06),
      color: BRIGHT,
      at: [-0.75, 1.76, z] as const,
      turn: [0, 0, 0.3] as const,
    })),
    { geometry: box(0.14, 0.07, 1.0), color: BRIGHT, at: [-0.82, 1.97, 0] },
    { geometry: new THREE.SphereGeometry(0.12, 8, 6), color: BRIGHT, at: [-0.82, 2.08, 0.22] },
    { geometry: box(0.5, 0.05, 0.07), color: STEEL, at: [-0.82, 2.1, -0.2], turn: [0, 0.5, 0] },
    { geometry: pole(0.02, 1.0), color: STEEL, at: [-0.85, 2.4, 0] },
    { geometry: box(0.36, 0.2, 0.02), color: 0xc23a2c, at: [-1.04, 2.74, 0] },
    { geometry: box(0.8, 0.09, 0.8), color: 0xe0dccf, at: [1.62, 0.86, 0], turn: [0, 0, 0.12] },
    { geometry: box(0.3, 0.16, 1.1), color: 0x2f6fd0, at: [-2.3, 0.7, 0] },
    ...rails(hull, 0.62, 0.97, 0.26),
  ]);
}

const SAIL_HULL: Hull = { length: 3.5, width: 1.05, side: 0.34, sheer: 0.22, depth: 0.34 };

function sail(points: readonly (readonly [number, number])[], belly: number): THREE.BufferGeometry {
  // A triangle cut into strips and pushed out in the middle, drawn from both sides.
  const [foot, head, clew] = points;
  const positions: number[] = [];
  const steps = 5;
  const at = (h: number, w: number): number[] => {
    const left = [foot[0] + (head[0] - foot[0]) * h, foot[1] + (head[1] - foot[1]) * h];
    const right = [clew[0] + (head[0] - clew[0]) * h, clew[1] + (head[1] - clew[1]) * h];
    return [
      left[0] + (right[0] - left[0]) * w,
      left[1] + (right[1] - left[1]) * w,
      Math.sin(w * Math.PI) * Math.sin(Math.min(1, h + 0.25) * Math.PI) * belly,
    ];
  };
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < 3; j++) {
      const [a, b] = [i / steps, (i + 1) / steps];
      const [u, v] = [j / 3, (j + 1) / 3];
      const quad = [at(a, u), at(a, v), at(b, v), at(b, u)];
      for (const k of [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]) positions.push(...quad[k]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

/** A sailing boat, its sails up at sea or furled along the boom in the harbor. */
export function sailboatShape(
  under: boolean,
  color: number,
  canvas = 0xd9d4c4,
): THREE.BufferGeometry {
  const hull = SAIL_HULL;
  const pieces: ShapePiece[] = [
    ...hullPieces(hull, color, 0xd6d6d0, 0x7a2a24),
    { geometry: deck(hull, 0.04, 0.03), color: TEAK },
    { geometry: box(1.05, 0.2, 0.56), color: BRIGHT, at: [0.1, 0.48, 0] },
    { geometry: box(1.07, 0.07, 0.58), color: GLASS, at: [0.1, 0.49, 0] },
    { geometry: pole(0.03, 4.1), color: 0xb7bdc6, at: [0.35, 2.4, 0] },
    { geometry: pole(0.022, 1.7), color: 0xb7bdc6, at: [-0.5, 0.92, 0], turn: [0, 0, Math.PI / 2] },
    { geometry: box(0.02, 0.02, 0.8), color: 0xb7bdc6, at: [0.35, 3.3, 0] },
    // Stays from the masthead to the bow and stern.
    { geometry: pole(0.008, 4.25), color: 0x6a707a, at: [1.02, 2.5, 0], turn: [0, 0, 0.35] },
    { geometry: pole(0.008, 4.45), color: 0x6a707a, at: [-0.68, 2.42, 0], turn: [0, 0, -0.5] },
    { geometry: box(0.26, 0.14, 0.015), color: 0xc23a2c, at: [0.5, 4.4, 0] },
  ];
  if (under) {
    pieces.push(
      {
        geometry: sail(
          [
            [0.3, 1.0],
            [0.32, 4.2],
            [-1.3, 1.0],
          ],
          0.26,
        ),
        color: canvas,
      },
      {
        geometry: sail(
          [
            [1.7, 0.72],
            [0.42, 3.9],
            [0.5, 0.85],
          ],
          0.22,
        ),
        color: 0xe3dfd2,
      },
    );
  } else {
    pieces.push({
      geometry: new THREE.CylinderGeometry(0.07, 0.1, 1.55, 6),
      color: 0x2f5fa8,
      at: [-0.48, 1.03, 0],
      turn: [0, 0, Math.PI / 2],
    });
  }
  return shapeOf(pieces);
}

const MOTOR_HULL: Hull = { length: 2.4, width: 0.95, side: 0.3, sheer: 0.18, depth: 0.22 };

/** An open motorboat in white where its own color goes. */
export function motorboatShape(): THREE.BufferGeometry {
  const hull = MOTOR_HULL;
  return shapeOf([
    ...hullPieces(hull, 0xe0e0e0, 0x9a9a9a, 0x8a8a8a),
    { geometry: deck(hull, 0.18, 0.05, 0, 0.62), color: 0x9b968a },
    { geometry: deck(hull, 0.01, 0.02, 0.6, 1), color: 0xffffff },
    { geometry: box(0.05, 0.24, 0.72), color: 0x5e8296, at: [0.26, 0.48, 0], turn: [0, 0, 0.5] },
    ...[-0.2, 0.2].map((z) => ({
      geometry: box(0.28, 0.24, 0.28),
      color: 0xf0ece0,
      at: [-0.15, 0.28, z] as const,
    })),
    { geometry: box(0.24, 0.22, 0.72), color: 0xf0ece0, at: [-0.78, 0.27, 0] },
    { geometry: box(0.2, 0.36, 0.22), color: 0x2c3038, at: [-1.28, 0.36, 0] },
    { geometry: box(0.1, 0.4, 0.08), color: 0x2c3038, at: [-1.3, 0.05, 0] },
  ]);
}

const FISHING_HULL: Hull = { length: 2.9, width: 1.15, side: 0.42, sheer: 0.4, depth: 0.3 };

/** A small wooden fishing boat with a wheelhouse, a mast and nets. */
export function fishingBoatShape(): THREE.BufferGeometry {
  const hull = FISHING_HULL;
  return shapeOf([
    ...hullPieces(hull, 0x2f7f8c, 0xd8b04a, 0x8a2f26),
    { geometry: deck(hull, 0.14, 0.05), color: 0x94683f },
    { geometry: box(0.7, 0.72, 0.66), color: BRIGHT, at: [0.25, 0.78, 0] },
    { geometry: box(0.72, 0.24, 0.68), color: GLASS, at: [0.27, 0.9, 0] },
    { geometry: box(0.86, 0.07, 0.8), color: 0xc23a2c, at: [0.25, 1.17, 0] },
    { geometry: pole(0.03, 1.5), color: 0xb98f5c, at: [-0.3, 1.2, 0] },
    { geometry: pole(0.02, 1.1), color: 0xb98f5c, at: [-0.72, 1.25, 0], turn: [0, 0, 1.0] },
    {
      geometry: new THREE.IcosahedronGeometry(0.24, 0),
      color: 0x3f6f5a,
      top: 0x5f9a78,
      at: [-0.85, 0.4, 0.1],
      scale: [1.5, 0.6, 1.2],
    },
    ...[-0.35, 0, 0.35].map((x, i) => ({
      geometry: new THREE.TorusGeometry(0.11, 0.045, 5, 9),
      color: i % 2 ? 0xd9d4c4 : 0xd0562c,
      at: [x - 0.3, 0.3, 0.56] as const,
    })),
    { geometry: box(0.3, 0.18, 0.3), color: 0xc49352, at: [-1.12, 0.42, -0.2] },
  ]);
}
