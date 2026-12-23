// A rug's worth of toys left out around the track, wherever there is room:
// alphabet block towers, a wooden train on its own loop, plastic dinosaurs,
// crayons on a drawing, marbles, dominoes, spinning tops, robots, a rubber
// duck, building-brick houses, toy cars, a game controller, snacks, socks
// and bleachers made of books for the peg dolls.

import * as THREE from 'three';
import { chunked } from '../chunks';
import { createRng, type Rng } from '../../sim/rng';
import type { Site } from '../../sim/site';
import type { Track } from '../../sim/track';
import type { Vec2 } from '../../sim/vec';
import { createColorBatch, type ColorBatch } from '../scenery/colorBatch';
import type { FanSpot } from '../scenery/fans';
import { cachedTextures, paintedTexture } from '../textures/noise';

const SEED = 661;
/** Toys lie within this of the middle of the rug, units. */
const REACH = { x: 50, z: 40, midZ: 5 };
const TRIES = 900;
/** Room left between a toy and the road's edge, units from the centerline. */
const ROAD_GAP = 4.6;

const RED = 0xcf3f34;
const BLUE = 0x2f66d0;
const YELLOW = 0xe6b52e;
const GREEN = 0x3c8f4c;
const ORANGE = 0xdf7a2c;
const PURPLE = 0x7a4fb0;
const WHITE = 0xe2ded2;
const DARK = 0x262b36;
const OAK = 0xb98a55;
const TOY_COLORS = [RED, BLUE, YELLOW, GREEN, ORANGE, PURPLE];

const keep = cachedTextures();

/** Everything a toy is built with, in its own frame: x, y, z from where it stands. */
interface Bench {
  random: Rng;
  add(
    geometry: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
    x: number,
    y: number,
    z: number,
    rx?: number,
    ry?: number,
    rz?: number,
    scale?: readonly [number, number, number],
  ): void;
  box(
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    x: number,
    y: number,
    z: number,
    ry?: number,
  ): void;
  /** A flat picture, standing or lying, in the toy's frame. */
  picture(
    texture: THREE.Texture,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
  ): void;
}

interface Toy {
  radius: number;
  build(bench: Bench): void;
}

const cylinder = (top: number, foot: number, height: number, sides = 12) =>
  new THREE.CylinderGeometry(top, foot, height, sides);
const ball = (radius: number, sides = 14) =>
  new THREE.SphereGeometry(radius, sides, Math.round(sides * 0.7));

function letterTexture(letter: string, color: string): THREE.Texture {
  return keep(`letter ${letter}`, () =>
    paintedTexture(
      64,
      64,
      (c, w) => {
        c.fillStyle = '#e3cfa4';
        c.fillRect(0, 0, w, w);
        c.strokeStyle = color;
        c.lineWidth = 6;
        c.strokeRect(5, 5, w - 10, w - 10);
        c.fillStyle = color;
        c.font = 'bold 42px Georgia, serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(letter, w / 2, w / 2 + 2);
      },
      { repeat: false },
    ),
  );
}

function letterBlock(
  b: Bench,
  letter: string,
  x: number,
  y: number,
  z: number,
  turn: number,
  size = 2,
): void {
  const color = ['#c23a2c', '#2f5fc0', '#2f7f46', '#b8741c'][letter.charCodeAt(0) % 4];
  b.box(size * 0.99, size, size * 0.99, 0xb89a66, x, y + size / 2, z, turn);
  for (let k = 0; k < 4; k++) {
    const a = turn + (k * Math.PI) / 2;
    b.picture(
      letterTexture(letter, color),
      size * 0.96,
      size * 0.96,
      x + Math.sin(a) * size * 0.502,
      y + size / 2,
      z + Math.cos(a) * size * 0.502,
      0,
      a,
    );
  }
  b.picture(
    letterTexture(letter, color),
    size * 0.96,
    size * 0.96,
    x,
    y + size * 1.002,
    z,
    -Math.PI / 2,
    0,
  );
}

function dinosaur(kind: 'longNeck' | 'spikes', color: number, belly: number): Toy {
  return {
    radius: 3.6,
    build(b) {
      const legs: [number, number][] = [
        [-1.1, -0.6],
        [-1.1, 0.6],
        [1.1, -0.6],
        [1.1, 0.6],
      ];
      for (const [x, z] of legs) b.add(cylinder(0.42, 0.5, 1.5, 9), color, x, 0.75, z);
      b.add(ball(1), color, 0, 2.1, 0, 0, 0, 0, [2, 1.15, 1.05]);
      b.add(ball(1), belly, 0, 1.75, 0, 0, 0, 0, [1.75, 0.95, 0.9]);
      for (let k = 0; k < 6; k++)
        b.add(
          ball(0.72 - k * 0.1, 10),
          color,
          -1.7 - k * 0.5,
          2 - k * 0.2,
          Math.sin(k * 0.6) * 0.3,
        );
      if (kind === 'longNeck') {
        for (let k = 0; k < 7; k++)
          b.add(ball(0.62 - k * 0.04, 10), color, 1.7 + k * 0.17, 2.5 + k * 0.52, 0);
        b.add(ball(0.5, 12), color, 3.2, 6, 0, 0, 0, -0.2, [1.4, 0.85, 0.8]);
        for (const z of [-0.3, 0.3]) b.add(ball(0.1, 8), DARK, 3.4, 6.2, z);
      } else {
        b.add(ball(0.72, 12), color, 2.4, 2, 0, 0, 0, 0, [1.2, 0.8, 0.8]);
        for (const z of [-0.42, 0.42]) b.add(ball(0.1, 8), DARK, 2.8, 2.25, z);
        for (let k = 0; k < 9; k++) {
          const t = k / 8;
          b.add(
            new THREE.ConeGeometry(0.42, 0.5 + Math.sin(t * Math.PI) * 0.9, 4),
            belly,
            1.7 - t * 4.2,
            3 + Math.sin(t * Math.PI) * 0.55 - t * 0.7,
            k % 2 ? 0.18 : -0.18,
            0,
            0,
            0,
            [1, 1, 0.35],
          );
        }
      }
    },
  };
}

const TRAIN_LOOP = 4.2;
const train: Toy = {
  radius: TRAIN_LOOP + 1.2,
  build(b) {
    // Wooden track: a ring with two grooves, then an engine and three wagons on it.
    for (const [inner, outer, y, color] of [
      [TRAIN_LOOP - 0.8, TRAIN_LOOP + 0.8, 0.02, 0xc79a62],
      [TRAIN_LOOP - 0.52, TRAIN_LOOP - 0.34, 0.31, 0x7d5630],
      [TRAIN_LOOP + 0.34, TRAIN_LOOP + 0.52, 0.31, 0x7d5630],
    ]) {
      if (y < 0.1) {
        const ring = new THREE.Shape();
        ring.absarc(0, 0, outer, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
        ring.holes.push(hole);
        b.add(
          new THREE.ExtrudeGeometry(ring, { depth: 0.28, bevelEnabled: false, curveSegments: 36 }),
          color,
          0,
          0.3,
          0,
          Math.PI / 2,
        );
      } else b.add(new THREE.RingGeometry(inner, outer, 48), color, 0, y, 0, -Math.PI / 2);
    }
    for (let car = 0; car < 4; car++) {
      const a = -car * 0.62;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      const turn = -a + Math.PI / 2;
      const at = (along: number, across: number): [number, number] => [
        cos * (TRAIN_LOOP + across) - sin * along,
        sin * (TRAIN_LOOP + across) + cos * along,
      ];
      const color = [RED, GREEN, YELLOW, BLUE][car];
      const [x, z] = at(0, 0);
      b.box(2.1, 0.32, 1.05, 0x9a6b3c, x, 0.72, z, turn);
      for (const along of [-0.7, 0.7]) {
        for (const across of [-0.52, 0.52]) {
          const [wx, wz] = at(along, across);
          b.add(cylinder(0.3, 0.3, 0.16, 12), DARK, wx, 0.6, wz, Math.PI / 2, 0, -turn);
        }
      }
      if (car === 0) {
        const [ex, ez] = at(0.35, 0);
        b.add(cylinder(0.45, 0.45, 1.3, 14), color, ex, 1.3, ez, 0, turn, Math.PI / 2);
        const [cx, cz] = at(-0.6, 0);
        b.box(0.75, 1.3, 0.98, color, cx, 1.5, cz, turn);
        b.box(0.95, 0.14, 1.15, DARK, cx, 2.2, cz, turn);
        const [sx, sz] = at(0.7, 0);
        b.add(cylinder(0.24, 0.15, 0.6, 10), DARK, sx, 2, sz);
        const [dx, dz] = at(0.2, 0);
        b.add(ball(0.2, 10), YELLOW, dx, 1.78, dz);
      } else {
        b.box(1.9, 0.6, 0.98, color, x, 1.15, z, turn);
        for (let k = 0; k < 4; k++) {
          const [lx, lz] = at((k % 2 ? 0.45 : -0.45) * 1, k > 1 ? 0.24 : -0.24);
          if (car === 1)
            b.add(
              cylinder(0.2, 0.2, 1.7, 8),
              0xa8743f,
              x + (lx - x) * 0.01,
              1.62 + (k > 1 ? 0.34 : 0),
              z + (k % 2 ? 0.2 : -0.2),
              0,
              turn,
              Math.PI / 2,
            );
          else b.add(ball(0.33, 8), TOY_COLORS[(k + car) % 6], lx, 1.6, lz);
        }
      }
    }
    // A signal and a little tree in the middle.
    b.add(cylinder(0.12, 0.2, 2.6, 8), OAK, -1.2, 1.3, 0.4);
    b.box(1, 0.3, 0.12, RED, -0.75, 2.4, 0.4);
    b.add(cylinder(0.2, 0.25, 0.8, 8), 0x7d5630, 1, 0.4, -0.6);
    b.add(new THREE.ConeGeometry(1, 1.6, 10), GREEN, 1, 1.5, -0.6);
    b.add(new THREE.ConeGeometry(0.75, 1.3, 10), GREEN, 1, 2.3, -0.6);
  },
};

const blockTower: Toy = {
  radius: 3,
  build(b) {
    const letters = 'RACEFUN';
    [
      [-1.15, 0, -0.9, 0.1],
      [1.1, 0, -0.8, -0.15],
      [0, 0, 1.25, 0.3],
      [-0.6, 2, -0.5, 0.35],
      [1.0, 2, 0.4, -0.3],
      [0.1, 4, 0, 0.12],
    ].forEach(([x, y, z, turn], k) => letterBlock(b, letters[k], x, y, z, turn));
    b.add(new THREE.ConeGeometry(1.1, 1.6, 4), RED, 0.1, 6.8, 0, 0, 0.9);
  },
};

const blockArch: Toy = {
  radius: 3.4,
  build(b) {
    for (const side of [-1, 1]) {
      b.box(1.3, 3.2, 1.3, side < 0 ? BLUE : GREEN, side * 2, 1.6, 0);
      b.add(cylinder(0.65, 0.65, 1.4, 14), YELLOW, side * 2, 3.9, 0);
    }
    b.box(5.6, 1, 1.3, RED, 0, 5.1, 0);
    b.add(cylinder(1.3, 1.3, 1.3, 24), ORANGE, 0, 5.6, 0, Math.PI / 2, 0, 0, [1, 1, 1]);
    b.add(new THREE.ConeGeometry(0.75, 1.3, 14), PURPLE, -2.2, 6.2, 0);
    b.add(new THREE.ConeGeometry(0.75, 1.3, 14), PURPLE, 2.2, 6.2, 0);
  },
};

/** A house of studded bricks. */
const brickHouse: Toy = {
  radius: 3.2,
  build(b) {
    const stud = cylinder(0.24, 0.24, 0.2, 10);
    b.box(5.6, 0.3, 4.8, GREEN, 0, 0.15, 0);
    for (let x = 0; x < 7; x++)
      for (let z = 0; z < 6; z++) b.add(stud, GREEN, (x - 3) * 0.8, 0.38, (z - 2.5) * 0.8);
    for (let row = 0; row < 4; row++) {
      const y = 0.3 + row * 0.9;
      const color = [RED, WHITE, RED, WHITE][row];
      for (const side of [-1, 1]) {
        b.box(4, 0.88, 0.78, color, 0, y + 0.44, side * 1.2);
        if (row !== 1 && row !== 2) b.box(0.78, 0.88, 1.6, color, side * 1.6, y + 0.44, 0);
        else b.box(0.7, 0.88, 0.5, 0x7fb4d0, side * 1.6, y + 0.44, 0);
      }
    }
    b.box(1, 1.7, 0.1, BLUE, 0, 1.2, 1.62);
    for (let k = 0; k < 3; k++) {
      b.box(4.6 - k * 1.3, 0.6, 3.8, 0x3a4356, 0, 4.2 + k * 0.6, 0);
    }
    for (const x of [-1.4, 1.4])
      for (const z of [-1.2, 0, 1.2]) b.add(stud, 0x3a4356, x * 1.4, 4.6, z);
    b.box(0.7, 1.2, 0.7, YELLOW, 1.2, 5.6, -1);
  },
};

const PAPER = { width: 8, height: 6 };
const crayons: Toy = {
  radius: 4.8,
  build(b) {
    const paper = keep('crayon drawing', () =>
      paintedTexture(
        512,
        384,
        (c, w, h) => {
          c.fillStyle = '#c9c6bc';
          c.fillRect(0, 0, w, h);
          c.lineCap = 'round';
          c.lineWidth = 9;
          const stroke = (color: string, draw: () => void) => {
            c.strokeStyle = color;
            c.beginPath();
            draw();
            c.stroke();
          };
          stroke('#3d434f', () => c.ellipse(w * 0.48, h * 0.56, 190, 112, 0, 0, 7));
          stroke('#3d434f', () => c.ellipse(w * 0.48, h * 0.56, 130, 60, 0, 0, 7));
          stroke('#c23a2c', () => c.rect(w * 0.16, h * 0.74, 62, 26));
          stroke('#2f5fc0', () => c.rect(w * 0.66, h * 0.3, 62, 26));
          stroke('#3a8a48', () => {
            for (const x of [250, 280, 310]) {
              c.moveTo(x, 236);
              c.lineTo(x - 12, 200);
              c.moveTo(x, 236);
              c.lineTo(x + 10, 196);
            }
          });
          stroke('#d99a1c', () => c.arc(62, 52, 26, 0, 7));
          c.fillStyle = '#7a4fa0';
          c.font = 'bold 44px "Comic Sans MS", cursive, sans-serif';
          c.fillText('MY TRACK', 210, 58);
        },
        { repeat: false },
      ),
    );
    b.box(PAPER.width, 0.04, PAPER.height, 0xc9c6bc, 0, 0.03, 0);
    b.picture(paper, PAPER.width, PAPER.height, 0, 0.06, 0, -Math.PI / 2, 0);
    TOY_COLORS.forEach((color, k) => {
      const a = b.random() * 3;
      const [x, z] =
        k < 2 ? [k * 2.4 - 1, 1.6 - k] : [Math.cos(k * 1.3) * 4.4, Math.sin(k * 1.3) * 3.7];
      b.add(cylinder(0.24, 0.24, 2.6, 10), color, x, 0.3, z, 0, a, Math.PI / 2);
      b.add(
        cylinder(0.252, 0.252, 0.18, 10),
        DARK,
        x + Math.cos(a) * 0.9,
        0.3,
        z - Math.sin(a) * 0.9,
        0,
        a,
        Math.PI / 2,
      );
      b.add(
        new THREE.ConeGeometry(0.2, 0.5, 10),
        color,
        x + Math.cos(a) * 1.55,
        0.3,
        z - Math.sin(a) * 1.55,
        0,
        a,
        -Math.PI / 2,
      );
    });
  },
};

const marbles: Toy = {
  radius: 2.4,
  build(b) {
    for (let k = 0; k < 13; k++) {
      const a = k * 2.4;
      const r = 0.55 * Math.sqrt(k) + b.random() * 0.2;
      const size = 0.3 + b.random() * 0.16;
      b.add(
        ball(size, 14),
        [0x3f9ac0, 0x4fae6a, 0xc9553f, 0xd9a93a, 0x8a5fc0, 0xd9d6cc][k % 6],
        Math.cos(a) * r,
        size,
        Math.sin(a) * r,
      );
    }
  },
};

const dominoes: Toy = {
  radius: 3.6,
  build(b) {
    for (let k = 0; k < 17; k++) {
      const a = -0.9 + k * 0.11;
      const [x, z] = [Math.sin(a) * 5 - 0.4, Math.cos(a) * 5 - 4.2];
      const fallen = k > 12;
      b.add(
        new THREE.BoxGeometry(0.9, 1.8, 0.28),
        k % 2 ? 0xd9d2bf : 0x2f3646,
        x,
        fallen ? 0.55 + (16 - k) * 0.06 : 0.9,
        z,
        fallen ? 1.05 : 0,
        a + Math.PI / 2,
        0,
      );
      if (!fallen)
        for (const dy of [-0.4, 0.4])
          b.add(
            ball(0.11, 6),
            k % 2 ? DARK : WHITE,
            x + Math.cos(a) * 0.15,
            0.9 + dy,
            z - Math.sin(a) * 0.15,
          );
    }
  },
};

const robot = (color: number): Toy => ({
  radius: 1.8,
  build(b) {
    for (const x of [-0.55, 0.55]) {
      b.box(0.62, 1.1, 0.7, 0x8d949e, x, 0.75, 0);
      b.box(0.8, 0.34, 1.2, DARK, x, 0.17, 0.12);
    }
    b.box(2, 2, 1.4, color, 0, 2.3, 0);
    b.box(1.4, 0.9, 0.1, 0xd9d2bf, 0, 2.5, 0.72);
    for (const [x, c] of [
      [-0.4, RED],
      [0, YELLOW],
      [0.4, GREEN],
    ])
      b.add(ball(0.14, 8), c, x, 2.6, 0.8);
    b.box(0.9, 0.12, 0.08, DARK, 0, 2.25, 0.78);
    b.box(1.5, 1.15, 1.2, 0xaab2bc, 0, 3.95, 0);
    for (const x of [-0.36, 0.36]) {
      b.add(cylinder(0.22, 0.22, 0.12, 12), YELLOW, x, 4.1, 0.62, Math.PI / 2);
      b.add(cylinder(0.22, 0.26, 1.5, 9), 0x8d949e, x * 3.5, 2.4, 0.12, 0.25, 0, 0);
      b.add(ball(0.32, 9), color, x * 3.5, 3.15, 0);
      b.add(
        new THREE.TorusGeometry(0.24, 0.1, 6, 10, 4.4),
        RED,
        x * 3.5,
        1.5,
        0.4,
        0,
        Math.PI / 2,
        0,
      );
    }
    b.add(cylinder(0.05, 0.05, 0.7, 6), DARK, 0, 4.8, 0);
    b.add(ball(0.18, 8), RED, 0, 5.2, 0);
    b.add(cylinder(0.06, 0.06, 0.5, 6), 0xd9a93a, 0, 2.4, -0.9, Math.PI / 2);
    b.add(new THREE.TorusGeometry(0.3, 0.08, 6, 12), 0xd9a93a, 0, 2.4, -1.3, 0, Math.PI / 2);
  },
});

const duck: Toy = {
  radius: 1.9,
  build(b) {
    b.add(ball(1.3, 18), YELLOW, 0, 1.05, 0, 0, 0, 0, [1.2, 0.85, 0.95]);
    b.add(new THREE.ConeGeometry(0.6, 1, 10), YELLOW, -1.5, 1.6, 0, 0, 0, 0.9);
    b.add(ball(0.85, 16), YELLOW, 0.75, 2.5, 0);
    b.add(ball(0.42, 12), ORANGE, 1.6, 2.4, 0, 0, 0, 0, [1.1, 0.42, 1]);
    for (const z of [-0.45, 0.45]) {
      b.add(ball(0.15, 9), DARK, 1.35, 2.8, z);
      b.add(ball(0.7, 12), 0xd6a324, -0.2, 1.3, z * 2.2, 0, 0, 0.15, [1.1, 0.6, 0.35]);
    }
  },
};

const spinningTop: Toy = {
  radius: 1.5,
  build(b) {
    const tilt = 0.42;
    [
      [0.1, 0.6, 0.5, RED],
      [0.6, 1.15, 0.35, YELLOW],
      [1.15, 1.2, 0.2, BLUE],
      [1.15, 0.7, 0.35, GREEN],
      [0.65, 0.15, 0.35, RED],
    ].reduce((y, [foot, top, high, color]) => {
      const middle = y + high / 2;
      b.add(
        cylinder(top, foot, high, 20),
        color,
        -Math.sin(tilt) * middle,
        Math.cos(tilt) * middle + 0.35,
        0,
        0,
        0,
        tilt,
      );
      return y + high;
    }, 0);
    b.add(
      cylinder(0.09, 0.09, 1, 8),
      OAK,
      -Math.sin(tilt) * 2.2,
      Math.cos(tilt) * 2.2 + 0.35,
      0,
      0,
      0,
      tilt,
    );
  },
};

const controller: Toy = {
  radius: 2.7,
  build(b) {
    b.box(3, 0.7, 1.7, 0x343a48, 0, 0.55, 0);
    for (const x of [-1.55, 1.55]) {
      b.add(ball(0.95, 14), 0x343a48, x, 0.55, 0.35, 0, x * 0.2, 0, [0.9, 0.55, 1.35]);
      b.add(cylinder(0.32, 0.36, 0.3, 12), 0x14171e, x * 0.55, 0.98, 0.42);
    }
    [RED, GREEN, BLUE, YELLOW].forEach((color, k) => {
      const a = (k * Math.PI) / 2;
      b.add(
        cylinder(0.15, 0.15, 0.14, 10),
        color,
        1.6 + Math.cos(a) * 0.32,
        1.08,
        -0.15 + Math.sin(a) * 0.32,
      );
    });
    b.box(0.72, 0.12, 0.22, 0x14171e, -1.6, 1.06, -0.15);
    b.box(0.22, 0.12, 0.72, 0x14171e, -1.6, 1.06, -0.15);
    for (let k = 0; k < 12; k++)
      b.add(ball(0.11, 6), 0x14171e, Math.sin(k * 0.7) * 0.7, 0.12, -1 - k * 0.17);
  },
};

const popcorn: Toy = {
  radius: 2.8,
  build(b) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      b.add(
        new THREE.CylinderGeometry(1.7, 1.15, 2.8, 2, 1, true, a, Math.PI / 6),
        k % 2 ? RED : WHITE,
        0,
        1.4,
        0,
      );
    }
    b.add(cylinder(1.6, 1.6, 0.2, 18), 0xd8c08a, 0, 2.6, 0);
    for (let k = 0; k < 46; k++) {
      const inside = k < 32;
      const a = b.random() * 6.3;
      const r = inside ? Math.sqrt(b.random()) * 1.4 : 1.9 + b.random() * 1.3;
      const size = 0.24 + b.random() * 0.12;
      b.add(
        new THREE.IcosahedronGeometry(size, 0),
        k % 4 ? 0xe6dcb8 : 0xd9b860,
        Math.cos(a) * r,
        inside ? 2.75 + (1.4 - r) * 0.4 : size * 0.8,
        Math.sin(a) * r,
        a,
        r,
        0,
      );
    }
  },
};

const cookies: Toy = {
  radius: 3,
  build(b) {
    b.add(cylinder(2.6, 1.8, 0.3, 30), 0xc3d4da, 0, 0.18, 0);
    b.add(new THREE.TorusGeometry(2.45, 0.1, 6, 34), 0x3f7fa0, 0, 0.36, 0, Math.PI / 2);
    [
      [0.7, 0.42, 0.5],
      [-0.9, 0.42, 0.4],
      [0, 0.42, -1],
      [0.15, 0.7, 0.1],
    ].forEach(([x, y, z], k) => {
      b.add(cylinder(0.85, 0.9, 0.26, 16), 0xb07a3e, x, y, z);
      for (let c = 0; c < 6; c++)
        b.add(
          ball(0.11, 6),
          0x4a2c18,
          x + Math.cos(c * 1.9 + k) * 0.48,
          y + 0.14,
          z + Math.sin(c * 1.9 + k) * 0.48,
        );
    });
    b.add(cylinder(0.72, 0.6, 2.2, 16), 0xdfe6ea, 3.1, 1.1, -1.6);
    b.add(cylinder(0.64, 0.64, 0.06, 16), WHITE, 3.1, 2.1, -1.6);
  },
};

const juice: Toy = {
  radius: 1.3,
  build(b) {
    b.box(1.6, 2.6, 1.1, ORANGE, 0, 1.3, 0);
    b.box(1.62, 0.8, 1.12, WHITE, 0, 1.3, 0);
    b.add(ball(0.36, 12), 0xe08a2c, 0, 1.32, 0.5, 0, 0, 0, [1, 1, 0.5]);
    b.add(cylinder(0.08, 0.08, 1.3, 7), WHITE, 0.4, 3.1, -0.2);
    b.add(cylinder(0.08, 0.08, 0.6, 7), RED, 0.62, 3.8, -0.2, 0, 0, -1);
  },
};

const sock: Toy = {
  radius: 2.2,
  build(b) {
    for (let k = 0; k < 7; k++)
      b.add(
        cylinder(0.72, 0.72, 0.42, 12),
        k % 2 ? 0x3f7f9a : 0xd9d4c4,
        -1.4 + k * 0.4,
        0.42,
        0,
        0,
        0,
        Math.PI / 2,
        [0.55, 1, 1],
      );
    b.add(ball(0.75, 12), 0x3f7f9a, 1.3, 0.42, 0.4, 0, 0.7, 0, [1.4, 0.55, 0.9]);
    b.add(ball(0.5, 10), RED, 2, 0.42, 0.9, 0, 0.7, 0, [1.1, 0.7, 1]);
  },
};

/** A chunky wooden car with a peg driver. */
const pullCar = (color: number): Toy => ({
  radius: 2.1,
  build(b) {
    b.box(3.4, 0.9, 1.5, color, 0, 0.95, 0);
    b.box(1.5, 0.8, 1.4, OAK, -0.35, 1.75, 0);
    for (const x of [-1.05, 1.05]) {
      for (const z of [-0.85, 0.85]) {
        b.add(cylinder(0.55, 0.55, 0.32, 16), 0x7d5630, x, 0.55, z, Math.PI / 2);
        b.add(cylinder(0.2, 0.2, 0.36, 10), YELLOW, x, 0.55, z, Math.PI / 2);
      }
    }
    b.add(cylinder(0.36, 0.36, 0.7, 12), BLUE, 0.95, 1.7, 0);
    b.add(ball(0.42, 12), 0xd9ac78, 0.95, 2.35, 0);
    for (let k = 0; k < 9; k++)
      b.add(
        cylinder(0.05, 0.05, 0.42, 5),
        WHITE,
        1.9 + k * 0.36,
        0.06,
        Math.sin(k * 0.8) * 0.5,
        0,
        0.3 * Math.cos(k),
        Math.PI / 2,
      );
  },
});

const stackRings: Toy = {
  radius: 1.6,
  build(b) {
    b.add(cylinder(1.2, 1.3, 0.4, 18), OAK, 0, 0.2, 0);
    TOY_COLORS.slice(0, 5).forEach((color, k) =>
      b.add(
        new THREE.TorusGeometry(0.95 - k * 0.12, 0.34, 9, 20),
        color,
        0,
        0.72 + k * 0.6,
        0,
        Math.PI / 2,
      ),
    );
    b.add(ball(0.42, 12), YELLOW, 0, 3.95, 0);
  },
};

const cone: Toy = {
  radius: 0.9,
  build(b) {
    b.box(1.5, 0.14, 1.5, ORANGE, 0, 0.07, 0);
    b.add(new THREE.ConeGeometry(0.55, 1.7, 12), ORANGE, 0, 0.95, 0);
    b.add(cylinder(0.3, 0.4, 0.35, 12), WHITE, 0, 0.92, 0);
  },
};

/** In order of size, so the big ones find room first. */
const TOYS: readonly Toy[] = [
  train,
  crayons,
  dinosaur('longNeck', 0x4f8f5a, 0xb9b26a),
  brickHouse,
  blockArch,
  dinosaur('spikes', 0xb5603a, 0xd9b04a),
  dominoes,
  blockTower,
  cookies,
  popcorn,
  controller,
  blockTower,
  marbles,
  sock,
  pullCar(RED),
  dinosaur('spikes', 0x5a6fb0, 0x9fc0d0),
  robot(BLUE),
  pullCar(GREEN),
  robot(RED),
  duck,
  stackRings,
  spinningTop,
  juice,
  duck,
  marbles,
  spinningTop,
  stackRings,
  cone,
  cone,
  cone,
  juice,
  cone,
];

/** Book bleachers beside the road: steps up, seats across, and how many to find room for. */
const BLEACHERS = {
  rows: 4,
  seats: 9,
  spacing: 0.92,
  depth: 1.5,
  rise: 0.75,
  front: 5.3,
  count: 4,
};

function addBleachers(
  track: Track,
  site: Site,
  batch: ColorBatch,
  random: Rng,
  colors: readonly string[],
): FanSpot[] {
  const fans: FanSpot[] = [];
  const n = track.centerline.length;
  const { rows, seats, spacing, depth, rise, front, count } = BLEACHERS;
  const width = seats * spacing + 0.6;
  let placed = 0;
  for (let step = 0; step < 44 && placed < count; step++) {
    const i = Math.floor((step * 0.618 * n) % n);
    const p = track.centerline[i];
    const normal = track.normals[i];
    if (track.bump[i] > 0.1) continue;
    for (const side of [1, -1]) {
      const away = { x: normal.x * side, z: normal.z * side };
      const at = (u: number, out: number): Vec2 => ({
        x: p.x + away.x * out + away.z * u,
        z: p.z + away.z * out - away.x * u,
      });
      let clear = true;
      for (let u = -width / 2; u <= width / 2 && clear; u += 1) {
        for (let out = front; out <= front + rows * depth; out += 1) {
          const q = at(u, out);
          if (!site.isFree(q.x, q.z, 0.7) || site.roadDistance(q.x, q.z) < front - 1) clear = false;
        }
      }
      if (!clear) continue;
      const turn = Math.atan2(away.x, away.z);
      for (let row = 0; row < rows; row++) {
        for (let level = 0; level <= row; level++) {
          const q = at((random() - 0.5) * 0.5, front + (row + 0.5) * depth);
          const color = new THREE.Color(
            colors[Math.floor(random() * colors.length)],
          ).multiplyScalar(0.78);
          const y = level * rise;
          batch.box(width, 0.07, depth + 0.1, color, q.x, y + 0.04, q.z, turn);
          batch.box(width, 0.07, depth + 0.1, color, q.x, y + rise - 0.04, q.z, turn);
          batch.box(width - 0.2, rise - 0.14, depth - 0.06, 0xd6cdb4, q.x, y + rise / 2, q.z, turn);
          const spine = at(-width / 2, front + (row + 0.5) * depth);
          batch.box(0.1, rise, depth + 0.1, color, spine.x, y + rise / 2, spine.z, turn);
        }
        for (let k = 0; k < seats; k++) {
          if (random() < 0.12) continue;
          const q = at(
            (k - (seats - 1) / 2) * spacing + (random() - 0.5) * 0.2,
            front + (row + 0.5) * depth,
          );
          fans.push({ x: q.x, y: (row + 1) * rise, z: q.z, facing: turn });
        }
      }
      for (let u = -width / 2; u <= width / 2; u += 1) {
        for (let out = front; out <= front + rows * depth; out += 1)
          site.claim(at(u, out).x, at(u, out).z, 0.8);
      }
      placed++;
      break;
    }
  }
  return fans;
}

/** Adds the bleachers, then the toys once the rest of the crowd has taken its place. */
export function createPlaythings(track: Track, site: Site, colors: readonly string[]) {
  const random = createRng(SEED);
  const batch = createColorBatch();
  return {
    bleachers: () => addBleachers(track, site, batch, random, colors),
    addToys(scene: THREE.Scene, floor: (x: number, z: number) => number): void {
      const pictures = new Map<THREE.Texture, THREE.BufferGeometry[]>();
      const frame = new THREE.Matrix4();
      const local = new THREE.Matrix4();
      const placement = (
        x: number,
        y: number,
        z: number,
        rx: number,
        ry: number,
        rz: number,
        scale: readonly [number, number, number],
      ) =>
        frame
          .clone()
          .multiply(
            local.compose(
              new THREE.Vector3(x, y, z),
              new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
              new THREE.Vector3(...scale),
            ),
          );
      const bench: Bench = {
        random,
        add: (geometry, color, x, y, z, rx = 0, ry = 0, rz = 0, scale = [1, 1, 1]) =>
          batch.add(geometry, color, placement(x, y, z, rx, ry, rz, scale)),
        box: (w, h, d, color, x, y, z, ry = 0) =>
          batch.add(new THREE.BoxGeometry(w, h, d), color, placement(x, y, z, 0, ry, 0, [1, 1, 1])),
        picture(texture, w, h, x, y, z, rx, ry) {
          const list = pictures.get(texture) ?? [];
          list.push(
            new THREE.PlaneGeometry(w, h).applyMatrix4(placement(x, y, z, rx, ry, 0, [1, 1, 1])),
          );
          pictures.set(texture, list);
        },
      };
      for (const toy of TOYS) {
        for (let tries = 0; tries < TRIES; tries++) {
          const x = (random() - 0.5) * 2 * REACH.x;
          const z = (random() - 0.5) * 2 * REACH.z + REACH.midZ;
          if (site.roadDistance(x, z) < ROAD_GAP + toy.radius || !site.isFree(x, z, toy.radius))
            continue;
          site.claim(x, z, toy.radius);
          frame.makeRotationY(random() * Math.PI * 2).setPosition(x, floor(x, z), z);
          toy.build(bench);
          break;
        }
      }
      const mesh = batch.build();
      if (mesh) scene.add(chunked(mesh, 26));
      for (const [map, planes] of pictures) {
        const material = new THREE.MeshLambertMaterial({ map });
        for (const plane of planes) {
          const picture = new THREE.Mesh(plane, material);
          picture.receiveShadow = true;
          scene.add(picture);
        }
      }
    },
  };
}
