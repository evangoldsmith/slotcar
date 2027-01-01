// Draws what trackside.ts laid out beside the road: ad boards for made-up
// sponsors and railings along the crowds, painted tire walls, arrow boards
// on sharp bends, marshals at their posts, floodlight masts, feather flags
// and the stalls and vehicles behind. Repeated pieces are instanced; the
// rest goes into a couple of merged meshes.

import * as THREE from 'three';
import type { HeightField } from '../../sim/terrain';
import type { Standing, TracksideLayout } from '../../sim/trackside';
import { byDetail } from '../detail';
import { cachedTextures, paintedTexture } from '../textures/noise';
import { createColorBatch, type ColorBatch } from './colorBatch';
import { addCopies, standing } from './instances';
import { shapeMaterial, shapeOf, type ShapePiece } from './shapes';
import { addStall } from './stalls';

const keep = cachedTextures();

/** Made-up sponsors: name, background, text color, stripe. */
const SPONSORS: readonly [string, string, string, string][] = [
  ['RAIL RACERS', '#e8452f', '#fffdf7', '#1d2433'],
  ['APEX TIRES', '#1d2433', '#ffd23f', '#ffd23f'],
  ['SLOT COLA', '#c22b2b', '#ffffff', '#ffffff'],
  ['VOLT MOTORS', '#2f6fe0', '#ffffff', '#ffd23f'],
  ['GRIP & GO', '#ffd23f', '#1d2433', '#e8452f'],
  ['BOLT CAFE', '#4a3226', '#ffe3b0', '#e8a04a'],
  ['TOFFEE JET', '#f2a93b', '#4a2a12', '#fffdf7'],
  ['LUCKY LUG', '#2f8f5b', '#ffffff', '#ffd23f'],
  ['TINY TURBO', '#7d53cf', '#ffffff', '#5ee0d0'],
  ['RIVET & SON', '#dcd6c8', '#1d2433', '#e8452f'],
  ['HAIRPIN FM', '#13a096', '#ffffff', '#1d2433'],
  ['PIT SNACKS', '#ff7aa2', '#3c1330', '#fffdf7'],
];
const BOARD_COLUMNS = 2;
const BOARD_ROWS = SPONSORS.length / BOARD_COLUMNS;
const BOARD = { height: 0.66, lift: 0.1, thickness: 0.05 };
const RAILING = { height: 0.84, bar: 0.035, color: 0xc4c9d1 };

function boardTexture(): THREE.Texture {
  return keep('boards', () =>
    paintedTexture(
      1024,
      128 * BOARD_ROWS,
      (c) => {
        SPONSORS.forEach(([name, back, front, stripe], i) => {
          const x = (i % BOARD_COLUMNS) * 512;
          const y = Math.floor(i / BOARD_COLUMNS) * 128;
          c.save();
          c.beginPath();
          c.rect(x, y, 512, 128);
          c.clip();
          c.fillStyle = back;
          c.fillRect(x, y, 512, 128);
          c.fillStyle = stripe;
          c.globalAlpha = 0.9;
          c.beginPath();
          c.moveTo(x, y + 128);
          c.lineTo(x + 46, y);
          c.lineTo(x + 74, y);
          c.lineTo(x + 28, y + 128);
          c.moveTo(x + 438, y + 128);
          c.lineTo(x + 484, y);
          c.lineTo(x + 512, y);
          c.lineTo(x + 466, y + 128);
          c.fill();
          c.globalAlpha = 1;
          c.fillStyle = front;
          c.font = 'bold 66px Fredoka, "Arial Rounded MT Bold", Arial, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(name, x + 256, y + 68, 350);
          c.strokeStyle = 'rgba(0,0,0,0.25)';
          c.lineWidth = 6;
          c.strokeRect(x, y, 512, 128);
          c.restore();
        });
      },
      { repeat: false, anisotropy: byDetail(8, 2) },
    ),
  );
}

function addPanels(scene: THREE.Scene, layout: TracksideLayout, ground: HeightField): void {
  const batch = createColorBatch();
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  for (const { from, to, away, kind, picture } of layout.panels) {
    // Seen from the road, `a` is the left end.
    const right = { x: -away.z, z: away.x };
    const forward = (to.x - from.x) * right.x + (to.z - from.z) * right.z > 0;
    const [a, b] = forward ? [from, to] : [to, from];
    const ya = ground(a.x, a.z);
    const yb = ground(b.x, b.z);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const turn = -Math.atan2(b.z - a.z, b.x - a.x);
    const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const y = (ya + yb) / 2;
    if (kind === 'board') {
      const cell = picture % SPONSORS.length;
      const u0 = (cell % BOARD_COLUMNS) / BOARD_COLUMNS;
      const v1 = 1 - Math.floor(cell / BOARD_COLUMNS) / BOARD_ROWS;
      const [u1, v0] = [u0 + 1 / BOARD_COLUMNS, v1 - 1 / BOARD_ROWS];
      const [low, high] = [BOARD.lift, BOARD.lift + BOARD.height];
      // Leaning back a touch, so it catches the light.
      const lean = 0.07;
      const corner = (
        p: { x: number; z: number },
        h: number,
        base: number,
        u: number,
        v: number,
      ) => {
        const back = h === high ? lean : 0;
        positions.push(p.x + away.x * back, base + h, p.z + away.z * back);
        normals.push(-away.x * 0.9, 0.43, -away.z * 0.9);
        uvs.push(u, v);
      };
      for (const [p, h, base, u, v] of [
        [a, low, ya, u0, v0],
        [b, low, yb, u1, v0],
        [b, high, yb, u1, v1],
        [a, low, ya, u0, v0],
        [b, high, yb, u1, v1],
        [a, high, ya, u0, v1],
      ] as const) {
        corner(p, h, base, u, v);
      }
      // The panel's back, its top rail and its feet.
      batch.box(
        length,
        BOARD.height,
        BOARD.thickness,
        0x59606e,
        middle.x + away.x * 0.075,
        y + BOARD.lift + BOARD.height / 2,
        middle.z + away.z * 0.075,
        turn,
      );
      batch.box(
        length,
        0.045,
        0.1,
        0xd4d8de,
        middle.x + away.x * 0.07,
        y + high + 0.02,
        middle.z + away.z * 0.07,
        turn,
      );
      for (const end of [a, b]) {
        batch.box(
          0.09,
          0.14,
          0.34,
          0x3a4050,
          end.x + away.x * 0.1,
          ground(end.x, end.z) + 0.06,
          end.z + away.z * 0.1,
          turn,
        );
      }
    } else {
      for (const share of [1, 0.55]) {
        batch.box(
          length,
          RAILING.bar,
          RAILING.bar,
          RAILING.color,
          middle.x,
          y + RAILING.height * share,
          middle.z,
          turn,
        );
      }
      const bars = Math.max(2, Math.round(length / byDetail(0.4, 1.2)));
      for (let k = 0; k <= bars; k++) {
        const t = k / bars;
        const thick = k === 0 || k === bars ? 0.055 : 0.026;
        batch.box(
          thick,
          RAILING.height,
          thick,
          RAILING.color,
          a.x + (b.x - a.x) * t,
          ya + (yb - ya) * t + RAILING.height / 2,
          a.z + (b.z - a.z) * t,
          turn,
        );
      }
    }
  }
  const frames = batch.build();
  if (frames) scene.add(frames);
  if (positions.length === 0) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const faces = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({
      map: boardTexture(),
      side: THREE.DoubleSide,
      emissive: 0x1c1c1c,
    }),
  );
  faces.receiveShadow = true;
  scene.add(faces);
}

/** Two or three tires on top of each other, the middle one painted. */
function tireStack(paint: number): THREE.BufferGeometry {
  const pieces: ShapePiece[] = [];
  for (let k = 0; k < 3; k++) {
    const y = 0.1 + k * 0.2;
    pieces.push({
      geometry: new THREE.CylinderGeometry(0.31, 0.31, 0.19, 12, 1, true),
      color: k === 1 ? paint : 0x25272d,
      top: k === 1 ? paint : 0x33363e,
      at: [0, y, 0],
    });
    pieces.push({
      geometry: new THREE.RingGeometry(0.15, 0.31, 12, 1),
      color: k === 1 ? paint : 0x3a3d46,
      at: [0, y + 0.095, 0],
      turn: [-Math.PI / 2, 0, 0],
    });
  }
  pieces.push({
    geometry: new THREE.CylinderGeometry(0.155, 0.155, 0.02, 10),
    color: 0x121317,
    at: [0, 0.4, 0],
  });
  return shapeOf(pieces);
}

function arrowTexture(): THREE.Texture {
  return keep('arrows', () =>
    paintedTexture(
      256,
      128,
      (c, w, h) => {
        c.fillStyle = '#f7f3e6';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#e23a2c';
        for (let k = 0; k < 3; k++) {
          const x = 22 + k * 78;
          c.beginPath();
          c.moveTo(x, 14);
          c.lineTo(x + 34, 14);
          c.lineTo(x + 68, h / 2);
          c.lineTo(x + 34, h - 14);
          c.lineTo(x, h - 14);
          c.lineTo(x + 34, h / 2);
          c.fill();
        }
        c.strokeStyle = '#1d2433';
        c.lineWidth = 8;
        c.strokeRect(0, 0, w, h);
      },
      { repeat: false },
    ),
  );
}

/** A marshal in orange beside a small shelter, holding a flag; faces −z. */
function marshalPost(flag: number): THREE.BufferGeometry {
  return shapeOf([
    { geometry: new THREE.BoxGeometry(1.3, 0.12, 1.1), color: 0x9a8a6c, at: [0, 0.06, 0.1] },
    { geometry: new THREE.BoxGeometry(1.24, 0.62, 0.05), color: 0xe9e4d6, at: [0, 0.42, -0.42] },
    { geometry: new THREE.BoxGeometry(1.24, 0.16, 0.06), color: 0xf0832b, at: [0, 0.42, -0.425] },
    ...[-0.58, 0.58].map((x): ShapePiece => ({
      geometry: new THREE.BoxGeometry(0.05, 1.7, 0.05),
      color: 0xcfd3da,
      at: [x, 0.85, 0.55],
    })),
    {
      geometry: new THREE.BoxGeometry(1.36, 0.06, 0.9),
      color: 0xf0832b,
      top: 0xffa14d,
      at: [0, 1.72, 0.3],
      turn: [0.14, 0, 0],
    },
    // The marshal.
    {
      geometry: new THREE.CylinderGeometry(0.17, 0.15, 0.42, 6),
      color: 0xf0832b,
      at: [0.12, 0.33, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.2, 0.18, 0.42, 7),
      color: 0xf0832b,
      top: 0xff9a45,
      at: [0.12, 0.74, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.205, 0.2, 0.07, 7),
      color: 0xf3f1d0,
      at: [0.12, 0.7, 0],
    },
    { geometry: new THREE.SphereGeometry(0.16, 8, 6), color: 0xc99368, at: [0.12, 1.1, 0] },
    {
      geometry: new THREE.SphereGeometry(0.175, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.5),
      color: 0xf4f1e6,
      at: [0.12, 1.12, 0.01],
    },
    {
      geometry: new THREE.CylinderGeometry(0.05, 0.05, 0.4, 5),
      color: 0xf0832b,
      at: [-0.14, 0.95, -0.08],
      turn: [0.3, 0, 0.9],
    },
    {
      geometry: new THREE.CylinderGeometry(0.016, 0.016, 0.9, 4),
      color: 0xd9d2c0,
      at: [-0.32, 1.32, -0.12],
      turn: [0, 0, 0.12],
    },
    {
      geometry: new THREE.BoxGeometry(0.52, 0.36, 0.015),
      color: flag,
      at: [-0.64, 1.58, -0.12],
      turn: [0, 0, 0.08],
    },
    // A fire extinguisher.
    {
      geometry: new THREE.CylinderGeometry(0.08, 0.08, 0.32, 6),
      color: 0xd2332a,
      at: [0.46, 0.28, 0.1],
    },
  ]);
}

function lightMast(): { frame: THREE.BufferGeometry; lamps: THREE.BufferGeometry } {
  const frame: ShapePiece[] = [
    { geometry: new THREE.CylinderGeometry(0.34, 0.4, 0.3, 6), color: 0x8b8f98, at: [0, 0.12, 0] },
    {
      geometry: new THREE.CylinderGeometry(0.07, 0.13, 7.4, 6),
      color: 0xa9afb9,
      top: 0xc9ced6,
      at: [0, 3.7, 0],
    },
    {
      geometry: new THREE.BoxGeometry(1.7, 0.95, 0.09),
      color: 0x4a505e,
      at: [0, 7.6, -0.05],
      turn: [0.35, 0, 0],
    },
  ];
  const lamps: ShapePiece[] = [];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 2; j++) {
      lamps.push({
        geometry: new THREE.CylinderGeometry(0.16, 0.13, 0.08, 8),
        color: 0xfff4d2,
        at: [-0.6 + i * 0.4, 7.4 + j * 0.42, -0.06 - j * 0.12 - 0.06],
        turn: [Math.PI / 2 + 0.35, 0, 0],
      });
    }
  }
  return { frame: shapeOf(frame), lamps: shapeOf(lamps) };
}

/** A tall narrow flag bent over at the top like a sail. */
function featherFlag(): { pole: THREE.BufferGeometry; sail: THREE.BufferGeometry } {
  const sail = new THREE.PlaneGeometry(0.62, 2.1, 3, 8);
  const position = sail.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const v = position.getY(i) / 2.1 + 0.5;
    const u = position.getX(i) / 0.62 + 0.5;
    const width = Math.sin(Math.min(1, (1 - v) * 2.4 + 0.12) * (Math.PI / 2));
    position.setXYZ(i, u * 0.62 * width, 0.75 + v * 2.1, Math.sin(u * 3 + v * 4) * 0.07 * u);
  }
  sail.computeVertexNormals();
  return {
    pole: shapeOf([
      {
        geometry: new THREE.CylinderGeometry(0.018, 0.026, 2.95, 5),
        color: 0xdadde2,
        at: [0, 1.47, 0],
      },
      {
        geometry: new THREE.CylinderGeometry(0.2, 0.24, 0.07, 6),
        color: 0x33384a,
        at: [0, 0.04, 0],
      },
    ]),
    sail: shapeOf([{ geometry: sail, color: 0xd6d6d6, top: 0xffffff }]),
  };
}

const FLAG_TINTS = [0xe8493c, 0x2f6fe0, 0xf2bf2e, 0x22a898, 0xf1ede2, 0x8659d8];

export interface TrackKitOptions {
  /** Color of every other tire stack and the marshals' flags. */
  tirePaint?: readonly [number, number];
}

/** Adds everything in the layout but the fans. */
export function addTrackKit(
  scene: THREE.Scene,
  layout: TracksideLayout,
  ground: HeightField,
  options: TrackKitOptions = {},
): void {
  addPanels(scene, layout, ground);
  const at = (s: Standing, lift = 0, scale = 1) =>
    standing(s.at.x, ground(s.at.x, s.at.z) + lift, s.at.z, s.turn, scale);
  const shapes = shapeMaterial();
  const shadow = { castShadow: true, receiveShadow: true };

  const paints = options.tirePaint ?? [0xe23b2e, 0xf1ede4];
  paints.forEach((paint, k) => {
    // Painted in runs, like a curb.
    const list = layout.tires.filter((_, i) => Math.floor(i / 3) % 2 === k);
    addCopies(
      scene,
      tireStack(paint),
      shapes,
      list.map((t) => ({ matrix: at(t) })),
      shadow,
    );
  });

  if (layout.arrows.length > 0) {
    const batch = createColorBatch();
    const face = new THREE.PlaneGeometry(1.5, 0.75).rotateY(Math.PI);
    const mirrored = face.clone();
    const uv = mirrored.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    const material = new THREE.MeshLambertMaterial({ map: arrowTexture(), emissive: 0x202020 });
    for (const [geometry, left] of [
      [face, false],
      [mirrored, true],
    ] as const) {
      addCopies(
        scene,
        geometry,
        material,
        layout.arrows.filter((a) => a.left === left).map((a) => ({ matrix: at(a, 1.06) })),
        { castShadow: true },
      );
    }
    for (const arrow of layout.arrows) {
      const y = ground(arrow.at.x, arrow.at.z);
      const out = { x: Math.sin(arrow.turn), z: Math.cos(arrow.turn) };
      batch.box(
        1.5,
        0.75,
        0.05,
        0x5a6170,
        arrow.at.x + out.x * 0.04,
        y + 1.06,
        arrow.at.z + out.z * 0.04,
        arrow.turn,
      );
      for (const side of [-0.55, 0.55]) {
        batch.box(
          0.07,
          1.4,
          0.07,
          0x7a818f,
          arrow.at.x + out.z * side + out.x * 0.09,
          y + 0.6,
          arrow.at.z - out.x * side + out.z * 0.09,
          arrow.turn,
        );
      }
    }
    const posts = batch.build();
    if (posts) scene.add(posts);
  }

  [0xf2c53a, 0x3f9a4c].forEach((flag, k) => {
    const list = layout.marshals.filter((_, i) => i % 2 === k);
    if (list.length === 0) return;
    addCopies(
      scene,
      marshalPost(flag),
      shapes,
      list.map((m) => ({ matrix: at(m) })),
      shadow,
    );
  });

  if (layout.lights.length > 0) {
    const mast = lightMast();
    const copies = layout.lights.map((l) => ({ matrix: at(l) }));
    addCopies(scene, mast.frame, shapes, copies, { castShadow: true });
    addCopies(scene, mast.lamps, new THREE.MeshBasicMaterial({ color: 0xfff4d2 }), copies);
  }

  if (layout.featherFlags.length > 0) {
    const flag = featherFlag();
    const matrices = layout.featherFlags.map((f) => at(f));
    addCopies(
      scene,
      flag.pole,
      shapes,
      matrices.map((matrix) => ({ matrix })),
      { castShadow: true },
    );
    addCopies(
      scene,
      flag.sail,
      shapeMaterial({ side: THREE.DoubleSide }),
      matrices.map((matrix, i) => ({
        matrix,
        tint: new THREE.Color(FLAG_TINTS[Math.floor(i / 2) % FLAG_TINTS.length]),
      })),
      { castShadow: true },
    );
  }

  const stalls: ColorBatch = createColorBatch();
  for (const stall of layout.stalls) {
    addStall(scene, stalls, stall.kind, stall, ground(stall.at.x, stall.at.z));
  }
  const built = stalls.build();
  if (built) scene.add(built);
}
