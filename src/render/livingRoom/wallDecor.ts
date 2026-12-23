// What hangs on and stands against the living room's walls: a tall bookcase,
// a shelf of model cars and trophies, a wall clock, framed pictures, a
// radiator, a light switch and a string of paper flags.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import type { LivingRoomScenery, WallSide } from '../../sim/themes/livingRoomData';
import { createColorBatch, type ColorBatch } from '../scenery/colorBatch';
import { matte, part, put, shiny } from '../softShapes';
import { wood } from '../textures/interior';
import { cachedTextures, paintedTexture, type Paint } from '../textures/noise';

const keep = cachedTextures();
const DECOR_SEED = 653;
/** The bookcase: size and its middle along the west wall, units. */
const BOOKCASE = { width: 26, height: 30, depth: 5, at: 26, shelves: 5 };

function picture(
  name: string,
  draw: (c: Paint, w: number, h: number) => void,
  w = 320,
  h = 240,
): THREE.Texture {
  return keep(`picture ${name}`, () => paintedTexture(w, h, draw, { repeat: false }));
}

const ART: Record<string, (c: Paint, w: number, h: number) => void> = {
  mountains(c, w, h) {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#f2a86a');
    sky.addColorStop(1, '#f7dfb2');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#f9efd0';
    c.beginPath();
    c.arc(w * 0.7, h * 0.34, 26, 0, 7);
    c.fill();
    for (const [y, color, seed] of [
      [0.55, '#b9788a', 1],
      [0.68, '#7f5f86', 2.4],
      [0.82, '#47506f', 4],
    ] as const) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 10)
        c.lineTo(x, h * y - Math.abs(Math.sin(x * 0.018 + seed)) * 46);
      c.lineTo(w, h);
      c.fill();
    }
  },
  track(c, w, h) {
    c.fillStyle = '#e9e2d0';
    c.fillRect(0, 0, w, h);
    const line = (width: number, color: string) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(60, 180);
      c.bezierCurveTo(20, 60, 120, 30, 150, 90);
      c.bezierCurveTo(180, 150, 220, 40, 270, 70);
      c.bezierCurveTo(310, 100, 280, 200, 210, 190);
      c.bezierCurveTo(150, 180, 90, 230, 60, 180);
      c.stroke();
    };
    line(22, '#2f3646');
    line(3, '#f2bf2e');
    c.fillStyle = '#c23a2c';
    c.font = 'bold 20px Arial, sans-serif';
    c.fillText('LAP RECORD', 24, 34);
  },
  shapes(c, w, h) {
    c.fillStyle = '#f0e8d6';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#c8553d';
    c.beginPath();
    c.arc(w * 0.36, h * 0.44, 62, 0, 7);
    c.fill();
    c.fillStyle = '#2f6f7e';
    c.fillRect(w * 0.44, h * 0.3, 96, 120);
    c.fillStyle = '#e3a73a';
    c.beginPath();
    c.moveTo(w * 0.2, h * 0.88);
    c.lineTo(w * 0.52, h * 0.52);
    c.lineTo(w * 0.72, h * 0.88);
    c.fill();
    c.strokeStyle = '#26303f';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(20, h * 0.7);
    c.bezierCurveTo(100, 40, 200, 260, w - 20, 60);
    c.stroke();
  },
  drawing(c, w, h) {
    // A child's drawing of a slot car under a big sun.
    c.fillStyle = '#f7f4ea';
    c.fillRect(0, 0, w, h);
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.strokeStyle = '#e9a92c';
    c.beginPath();
    c.arc(56, 54, 24, 0, 7);
    c.stroke();
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      c.beginPath();
      c.moveTo(56 + Math.cos(a) * 32, 54 + Math.sin(a) * 32);
      c.lineTo(56 + Math.cos(a) * 46, 54 + Math.sin(a) * 46);
      c.stroke();
    }
    c.strokeStyle = '#3a8a48';
    c.beginPath();
    c.moveTo(10, 200);
    c.quadraticCurveTo(160, 190, w - 10, 204);
    c.stroke();
    c.strokeStyle = '#d23a34';
    c.beginPath();
    c.moveTo(80, 180);
    c.lineTo(84, 146);
    c.lineTo(126, 140);
    c.lineTo(150, 112);
    c.lineTo(206, 112);
    c.lineTo(228, 142);
    c.lineTo(262, 150);
    c.lineTo(262, 180);
    c.closePath();
    c.stroke();
    c.strokeStyle = '#2f5fd0';
    for (const x of [122, 226]) {
      c.beginPath();
      c.arc(x, 182, 17, 0, 7);
      c.stroke();
    }
    c.fillStyle = '#7a4fa0';
    c.font = 'bold 26px "Comic Sans MS", cursive, sans-serif';
    c.fillText('VROOM!', 200, 66);
  },
};

function framed(
  wall: THREE.Group,
  art: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  frame: THREE.Material,
): void {
  put(part(new THREE.BoxGeometry(w, h, 0.5), frame), x, y, z + 0.25, wall);
  put(
    new THREE.Mesh(new THREE.PlaneGeometry(w - 0.8, h - 0.8), matte(0xe6e0d2)),
    x,
    y,
    z + 0.52,
    wall,
  );
  put(
    new THREE.Mesh(
      new THREE.PlaneGeometry(w - 2.4, h - 2.4),
      new THREE.MeshLambertMaterial({ map: picture(art, ART[art]) }),
    ),
    x,
    y,
    z + 0.55,
    wall,
  );
}

function clockFace(): THREE.Texture {
  return picture(
    'clock',
    (c, w) => {
      c.fillStyle = '#f4efe2';
      c.fillRect(0, 0, w, w);
      c.translate(w / 2, w / 2);
      c.fillStyle = '#26303f';
      for (let k = 0; k < 60; k++) {
        c.save();
        c.rotate((k / 60) * Math.PI * 2);
        c.fillRect(-1.5, -w * 0.46, k % 5 ? 2 : 5, k % 5 ? 8 : 18);
        c.restore();
      }
      c.font = 'bold 30px Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let k = 1; k <= 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        c.fillText(String(k), Math.sin(a) * w * 0.35, -Math.cos(a) * w * 0.35);
      }
      // Ten to two, as clocks in pictures always are.
      for (const [angle, long, wide, color] of [
        [-1.05, 0.22, 9, '#26303f'],
        [0.94, 0.33, 6, '#26303f'],
        [2.6, 0.36, 2.5, '#c23a2c'],
      ] as const) {
        c.save();
        c.rotate(angle);
        c.fillStyle = color;
        c.fillRect(-wide / 2, -w * long, wide, w * (long + 0.05));
        c.restore();
      }
      c.beginPath();
      c.arc(0, 0, 8, 0, 7);
      c.fillStyle = '#c23a2c';
      c.fill();
    },
    256,
    256,
  );
}

/** A small trophy cup. */
function trophy(
  batch: ColorBatch,
  x: number,
  y: number,
  z: number,
  size: number,
  color: number,
): void {
  const put3 = (geometry: THREE.BufferGeometry, tint: number, dy: number) =>
    batch.add(
      geometry,
      tint,
      new THREE.Matrix4().makeScale(size, size, size).setPosition(x, y + dy * size, z),
    );
  put3(new THREE.CylinderGeometry(0.5, 0.6, 0.4, 10), 0x3a2a20, 0.2);
  put3(new THREE.CylinderGeometry(0.1, 0.24, 0.6, 8), color, 0.7);
  put3(new THREE.CylinderGeometry(0.62, 0.2, 0.9, 12), color, 1.4);
  for (const side of [-1, 1]) {
    batch.add(
      new THREE.TorusGeometry(0.3, 0.07, 5, 10),
      color,
      new THREE.Matrix4()
        .makeScale(size, size, size)
        .setPosition(x + side * 0.68 * size, y + 1.45 * size, z),
    );
  }
}

function addBookcase(
  wall: THREE.Group,
  z: number,
  floorY: number,
  colors: readonly string[],
): void {
  const { width, height, depth, at, shelves } = BOOKCASE;
  const random = createRng(DECOR_SEED);
  const oak = wood(0x9a6b42);
  const dark = wood(0x6b4629);
  const slab = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    out: number,
    m: THREE.Material,
  ) => put(part(new THREE.BoxGeometry(w, h, d), m), at + x, floorY + y, z + out, wall);
  slab(width, height, 0.3, 0, height / 2, 0.4, dark);
  for (const side of [-1, 1])
    slab(0.8, height, depth, (side * (width - 0.8)) / 2, height / 2, depth / 2 + 0.3, oak);
  slab(width + 1, 0.9, depth + 0.8, 0, height + 0.2, depth / 2 + 0.4, oak);
  slab(width, 1.4, depth - 0.3, 0, 0.7, depth / 2 + 0.2, oak);
  const things = createColorBatch();
  const gap = (height - 2) / shelves;
  for (let s = 0; s < shelves; s++) {
    const y = 1.4 + s * gap;
    slab(width - 1.4, 0.5, depth - 0.3, 0, y + 0.1, depth / 2 + 0.3, oak);
    const top = floorY + y + 0.35;
    let x = -width / 2 + 1.2;
    while (x < width / 2 - 1.6) {
      if (random() < 0.12) {
        // Something other than books: a trophy, a globe or a box.
        const kind = random();
        const px = at + x + 1.5;
        if (kind < 0.4) trophy(things, px, top, z + 2.6, 1.3, 0xd9a93a);
        else if (kind < 0.7) {
          things.add(
            new THREE.SphereGeometry(1.2, 14, 10),
            0x3f7fa8,
            new THREE.Matrix4().makeTranslation(px, top + 1.9, z + 2.6),
          );
          things.add(
            new THREE.CylinderGeometry(0.7, 0.9, 0.3, 10),
            0x6b4629,
            new THREE.Matrix4().makeTranslation(px, top + 0.15, z + 2.6),
          );
          things.box(0.16, 0.6, 0.16, 0x6b4629, px, top + 0.5, z + 2.6);
        } else things.box(2.4, 2, 2.6, 0xb98f5c, px, top + 1, z + 2.6);
        x += 3.6;
        continue;
      }
      const thick = 0.5 + random() * 0.6;
      const tall = gap * (0.55 + random() * 0.26);
      const deep = 2.6 + random() * 1;
      const lean = random() < 0.08 ? 0.16 : 0;
      const color = new THREE.Color(colors[Math.floor(random() * colors.length)]).multiplyScalar(
        0.72 + random() * 0.3,
      );
      const m = new THREE.Matrix4()
        .makeRotationZ(lean)
        .setPosition(at + x + thick / 2 + lean * 2, top + tall / 2, z + 0.9 + deep / 2);
      things.add(new THREE.BoxGeometry(thick, tall, deep), color, m);
      for (const band of [0.32, -0.3]) {
        things.add(
          new THREE.BoxGeometry(thick + 0.02, 0.14, 0.04),
          0xe0c98a,
          m.clone().multiply(new THREE.Matrix4().makeTranslation(0, tall * band, deep / 2)),
        );
      }
      x += thick + 0.04 + lean * 4;
    }
  }
  // On top: a model ship's place taken by boxes, a plant and more cups.
  const crown = floorY + height + 0.65;
  for (let k = 0; k < 4; k++) {
    things.box(
      6 - k * 0.6,
      1.1,
      3.6,
      new THREE.Color(colors[k % colors.length]).multiplyScalar(0.8),
      at - 7 + k * 0.2,
      crown + 0.55 + k * 1.1,
      z + 3,
      k * 0.06,
    );
  }
  trophy(things, at + 1, crown, z + 3, 1.9, 0xd9a93a);
  trophy(things, at + 4.6, crown, z + 3, 1.5, 0xb9bfc8);
  trophy(things, at + 7.8, crown, z + 3, 1.3, 0xb87a45);
  const mesh = things.build();
  if (mesh) wall.add(mesh);
}

/** Paper flags on a string that sags between two points along a wall. */
function addPaperFlags(wall: THREE.Group, z: number, from: number, to: number, y: number): void {
  const count = 15;
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count;
    const x = from + (to - from) * t;
    const hang = y - Math.sin(t * Math.PI) * 3.4;
    positions.push(x - 1, hang, z, x, hang - 2.4, z + 0.15, x + 1, hang, z);
    color.set([0xd9473a, 0xe9b92c, 0x2f8f8a, 0x3a6fd0, 0xe6e0d2][k % 5]);
    for (let n = 0; n < 3; n++) colors.push(color.r, color.g, color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  wall.add(
    new THREE.Mesh(
      geometry,
      new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    ),
  );
}

/** A cast-iron radiator under a window. */
function addRadiator(wall: THREE.Group, z: number, floorY: number, x: number): void {
  const iron = shiny(0xd9d6cc, 50);
  for (let k = 0; k < 12; k++) {
    const rib = part(new THREE.CapsuleGeometry(0.5, 6.4, 4, 8), iron);
    rib.scale.set(1, 1, 1.5);
    put(rib, x + (k - 5.5) * 1.25, floorY + 4.6, z + 1.3, wall);
  }
  for (const y of [1.9, 7.4]) {
    const pipe = part(new THREE.CylinderGeometry(0.28, 0.28, 16, 8), iron);
    pipe.rotation.z = Math.PI / 2;
    put(pipe, x, floorY + y, z + 1.3, wall);
  }
}

export function addWallDecor(
  wall: (side: WallSide) => THREE.Group,
  room: LivingRoomScenery,
  z: number,
  floorY: number,
): void {
  const black = shiny(0x2b2f3a, 70);
  const oak = wood(0x8a5c36);
  const gold = shiny(0xb98f3c, 80);

  const west = wall('west');
  addBookcase(west, z, floorY, room.bookColors);
  framed(west, 'mountains', -34, floorY + 27, z, 11, 8.6, oak);
  framed(west, 'shapes', 3.4, floorY + 28.5, z, 9.5, 7.6, black);
  addPaperFlags(west, z + 0.3, -30, 8, floorY + 40);

  const south = wall('south');
  framed(south, 'track', -34, floorY + 27, z, 14, 10.6, black);
  framed(south, 'drawing', 34, floorY + 27, z, 12, 9.2, gold);
  addPaperFlags(south, z + 0.3, -24, 24, floorY + 41);

  const north = wall('north');
  framed(north, 'shapes', -40, floorY + 28, z, 10, 8, gold);
  framed(north, 'drawing', 40, floorY + 28, z, 9, 7, oak);
  addRadiator(north, z, floorY, 44);

  // The east wall: a clock, a light switch by the door and a shelf of cups and model cars.
  const east = wall('east');
  const rim = part(new THREE.TorusGeometry(4, 0.45, 8, 32), oak);
  put(rim, 2, floorY + 32, z + 0.5, east);
  put(
    new THREE.Mesh(
      new THREE.CircleGeometry(3.9, 32),
      new THREE.MeshLambertMaterial({ map: clockFace() }),
    ),
    2,
    floorY + 32,
    z + 0.35,
    east,
  );
  put(
    part(new THREE.BoxGeometry(1.5, 2.2, 0.3), matte(0xe6e2d8)),
    12.6,
    floorY + 17,
    z + 0.15,
    east,
  );
  put(
    part(new THREE.BoxGeometry(0.5, 0.9, 0.3), matte(0xf4f1e8)),
    12.6,
    floorY + 17,
    z + 0.35,
    east,
  );
  const shelf = createColorBatch();
  const y = floorY + 24;
  put(part(new THREE.BoxGeometry(24, 0.7, 4), oak), -26, y, z + 2, east);
  for (const x of [-35, -17])
    put(part(new THREE.BoxGeometry(0.6, 2.4, 3.2), oak), x, y - 1.4, z + 1.7, east);
  trophy(shelf, -35, y + 0.35, z + 2, 1.7, 0xd9a93a);
  trophy(shelf, -31.4, y + 0.35, z + 2, 1.3, 0xb9bfc8);
  [0xd9473a, 0x2f6fe0, 0xe9b92c, 0x2f8f5b].forEach((color, k) => {
    const x = -27 + k * 3.6;
    shelf.box(3, 0.7, 1.4, color, x, y + 0.95, z + 2);
    shelf.box(1.5, 0.55, 1.2, 0x3c4653, x - 0.1, y + 1.5, z + 2);
    shelf.box(1.3, 0.1, 1.15, color, x - 0.1, y + 1.8, z + 2);
    for (const dx of [-0.95, 0.95]) {
      for (const dz of [-0.6, 0.6]) {
        shelf.add(
          new THREE.CylinderGeometry(0.34, 0.34, 0.25, 10),
          0x1f2126,
          new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x + dx, y + 0.68, z + 2 + dz),
        );
      }
    }
  });
  const mesh = shelf.build();
  if (mesh) east.add(mesh);
  framed(east, 'mountains', -26, floorY + 34, z, 12, 9, gold);
}
