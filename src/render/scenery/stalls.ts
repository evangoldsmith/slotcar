// Stalls and vehicles for the space behind the crowds: food trucks,
// pop-up tents, a drinks stand, a merchandise stand, a row of toilets, a
// picnic spot, camper vans and a big screen on legs. All plain colors, put
// into one shared batch; signs and the screen carry small pictures.

import * as THREE from 'three';
import type { Standing } from '../../sim/trackside';
import { cachedTextures, paintedTexture } from '../textures/noise';
import type { ColorBatch } from './colorBatch';

const keep = cachedTextures();

function signTexture(text: string, back: string, front: string): THREE.Texture {
  return keep(`sign ${text} ${back}`, () =>
    paintedTexture(
      256,
      64,
      (c, w, h) => {
        c.fillStyle = back;
        c.fillRect(0, 0, w, h);
        c.fillStyle = front;
        c.font = 'bold 40px Fredoka, "Arial Rounded MT Bold", Arial, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, w / 2, h / 2 + 2, w - 16);
      },
      { repeat: false, anisotropy: 4 },
    ),
  );
}

function screenTexture(): THREE.Texture {
  return keep('screen', () =>
    paintedTexture(
      512,
      288,
      (c, w, h) => {
        const sky = c.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#5fb3ea');
        sky.addColorStop(0.55, '#cdeafa');
        sky.addColorStop(0.56, '#78b34f');
        sky.addColorStop(1, '#5c943d');
        c.fillStyle = sky;
        c.fillRect(0, 0, w, h);
        // The road into the distance with two cars on it.
        c.fillStyle = '#4b5160';
        c.beginPath();
        c.moveTo(250, 160);
        c.lineTo(290, 160);
        c.lineTo(470, h);
        c.lineTo(30, h);
        c.fill();
        c.strokeStyle = '#e8ebef';
        c.lineWidth = 4;
        for (const x of [170, 330]) {
          c.beginPath();
          c.moveTo(270, 160);
          c.lineTo(x, h);
          c.stroke();
        }
        for (const [x, y, s, color] of [
          [196, 226, 1, '#e8452f'],
          [300, 196, 0.62, '#ffd23f'],
        ] as const) {
          c.fillStyle = 'rgba(0,0,0,0.3)';
          c.fillRect(x - 36 * s, y + 18 * s, 76 * s, 9 * s);
          c.fillStyle = color;
          c.fillRect(x - 34 * s, y - 6 * s, 68 * s, 24 * s);
          c.fillRect(x - 22 * s, y - 22 * s, 44 * s, 18 * s);
          c.fillStyle = '#28405a';
          c.fillRect(x - 18 * s, y - 18 * s, 36 * s, 11 * s);
        }
        c.fillStyle = '#e8452f';
        c.fillRect(16, 16, 92, 34);
        c.fillStyle = '#fffdf7';
        c.font = 'bold 25px Fredoka, Arial, sans-serif';
        c.textBaseline = 'middle';
        c.fillText('LIVE', 34, 34);
        c.fillStyle = 'rgba(29,36,51,0.85)';
        c.fillRect(0, h - 40, w, 40);
        c.fillStyle = '#ffd23f';
        c.fillText('LAP 3 / 5', 18, h - 19);
      },
      { repeat: false, anisotropy: 4 },
    ),
  );
}

/** Draws in the stall's own axes: x to its right, z away from the road. */
interface Pen {
  box(
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
    turn?: number,
  ): void;
  shape(
    geometry: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    rx?: number,
    ry?: number,
    rz?: number,
  ): void;
  picture(
    texture: THREE.Texture,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    glow?: boolean,
  ): void;
}

function pen(scene: THREE.Scene, batch: ColorBatch, stall: Standing, y0: number): Pen {
  const holder = new THREE.Matrix4()
    .makeRotationY(stall.turn)
    .setPosition(stall.at.x, y0, stall.at.z);
  const matrix = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  return {
    box(w, h, d, color, x, y, z, turn = 0) {
      matrix.compose(
        position.set(x, y, z),
        quaternion.setFromEuler(euler.set(0, turn, 0)),
        scale.set(w, h, d),
      );
      batch.add(unit, color, holder.clone().multiply(matrix));
    },
    shape(geometry, color, x, y, z, rx = 0, ry = 0, rz = 0) {
      matrix.compose(
        position.set(x, y, z),
        quaternion.setFromEuler(euler.set(rx, ry, rz)),
        scale.set(1, 1, 1),
      );
      batch.add(geometry, color, holder.clone().multiply(matrix));
    },
    picture(texture, w, h, x, y, z, glow = false) {
      const material = glow
        ? new THREE.MeshBasicMaterial({ map: texture })
        : new THREE.MeshLambertMaterial({ map: texture, emissive: 0x1c1c1c });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), material);
      mesh.applyMatrix4(holder.clone().multiply(matrix.makeTranslation(x, y, z)));
      scene.add(mesh);
    },
  };
}

function wheel(p: Pen, x: number, z: number, radius = 0.3): void {
  p.shape(
    new THREE.CylinderGeometry(radius, radius, 0.18, 10),
    0x24262c,
    x,
    radius,
    z,
    Math.PI / 2,
  );
  p.shape(
    new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, 0.2, 8),
    0xb9bec7,
    x,
    radius,
    z,
    Math.PI / 2,
  );
}

function awning(p: Pen, width: number, depth: number, y: number, z: number, color: number): void {
  const stripes = Math.round(width / 0.32);
  for (let k = 0; k < stripes; k++) {
    const w = width / stripes;
    p.shape(
      new THREE.BoxGeometry(w, 0.05, depth),
      k % 2 ? 0xf3efe4 : color,
      -width / 2 + (k + 0.5) * w,
      y,
      z,
      0.32,
    );
  }
}

function bunting(p: Pen, width: number, y: number, z: number): void {
  const colors = [0xe8493c, 0xf2bf2e, 0x2f6fe0, 0x3f9a4c];
  const count = Math.round(width / 0.3);
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count;
    const sag = Math.sin(t * Math.PI) * 0.16;
    p.shape(
      new THREE.ConeGeometry(0.1, 0.2, 3),
      colors[k % 4],
      -width / 2 + t * width,
      y - sag,
      z,
      Math.PI,
    );
  }
}

function truck(p: Pen, name: string, body: number, back: string, front: string): void {
  p.box(3.6, 1.55, 1.7, body, 0, 1.15, 0);
  p.box(3.66, 0.2, 1.76, 0xf3efe4, 0, 0.62, 0);
  p.box(0.75, 1.1, 1.6, body, 2.12, 0.92, 0);
  p.box(0.1, 0.5, 1.3, 0x7fb6d4, 2.47, 1.12, 0);
  p.box(3.7, 0.09, 1.8, 0xe9e5da, 0, 1.96, 0);
  // The serving hatch, its counter and the people inside.
  p.box(2.1, 0.75, 0.08, 0x33291f, -0.35, 1.35, -0.86);
  p.box(2.3, 0.07, 0.42, 0xd9c39a, -0.35, 0.95, -1.0);
  for (const [x, color] of [
    [-0.8, 0xf3efe4],
    [0.1, 0xe8493c],
  ] as const) {
    p.box(0.34, 0.4, 0.2, color, x, 1.2, -0.86);
    p.shape(new THREE.SphereGeometry(0.15, 7, 5), 0xc99368, x, 1.52, -0.88);
  }
  for (let k = 0; k < 4; k++)
    p.shape(
      new THREE.CylinderGeometry(0.05, 0.04, 0.16, 6),
      k % 2 ? 0xe8493c : 0xf2bf2e,
      -1.1 + k * 0.22,
      1.06,
      -1.08,
    );
  awning(p, 2.4, 0.8, 1.88, -1.2, body);
  p.picture(signTexture(name, back, front), 2, 0.5, -0.3, 2.3, -0.6);
  p.box(2.06, 0.56, 0.06, 0x3a4050, -0.3, 2.3, -0.56);
  p.shape(new THREE.CylinderGeometry(0.12, 0.12, 0.4, 7), 0x9aa0aa, -1.3, 2.15, 0.3);
  wheel(p, -1.15, -0.8);
  wheel(p, -1.15, 0.8);
  wheel(p, 1.75, -0.8);
  wheel(p, 1.75, 0.8);
}

function table(p: Pen, x: number, z: number): void {
  p.box(1.3, 0.06, 0.6, 0xa9804f, x, 0.62, z);
  for (const side of [-0.55, 0.55]) p.box(1.3, 0.05, 0.24, 0xa9804f, x, 0.36, z + side);
  for (const end of [-0.5, 0.5]) p.box(0.07, 0.6, 1.2, 0x8a6640, x + end, 0.32, z);
}

function canopy(p: Pen, size: number, color: number, x = 0, z = 0): void {
  for (const dx of [-1, 1])
    for (const dz of [-1, 1])
      p.box(0.06, 1.9, 0.06, 0xd9dde3, x + (dx * size) / 2, 0.95, z + (dz * size) / 2);
  p.shape(
    new THREE.ConeGeometry((size / 2) * Math.SQRT2 + 0.12, 0.75, 4),
    color,
    x,
    2.25,
    z,
    0,
    Math.PI / 4,
  );
  for (const side of [-1, 1]) {
    p.box(size + 0.16, 0.2, 0.03, 0xf3efe4, x, 1.82, z + (side * (size + 0.12)) / 2);
    p.box(0.03, 0.2, size + 0.16, 0xf3efe4, x + (side * (size + 0.12)) / 2, 1.82, z);
  }
}

function van(p: Pen, body: number, roof: number): void {
  p.box(3.5, 0.75, 1.55, body, 0, 0.78, 0);
  p.box(3.3, 0.7, 1.45, roof, 0.05, 1.5, 0);
  p.box(3.54, 0.08, 1.6, 0xe6e2d6, 0, 1.14, 0);
  for (const side of [-1, 1]) {
    for (const x of [-1.05, -0.2, 0.65]) p.box(0.62, 0.38, 0.03, 0x7fb6d4, x, 1.5, side * 0.735);
    wheel(p, -1.1, side * 0.7, 0.29);
    wheel(p, 1.1, side * 0.7, 0.29);
  }
  p.box(0.03, 0.5, 1.15, 0x7fb6d4, 1.71, 1.5, 0);
  p.box(1.5, 0.12, 0.9, 0xb4884f, -0.4, 1.93, 0);
  p.box(0.6, 0.24, 0.5, 0xc44536, -0.5, 2.06, 0.05);
}

/** Draws one stall. Unknown kinds draw a plain tent. */
export function addStall(
  scene: THREE.Scene,
  batch: ColorBatch,
  kind: string,
  stall: Standing,
  groundY: number,
): void {
  const p = pen(scene, batch, stall, groundY);
  switch (kind) {
    case 'burgers':
      truck(p, 'BURGERS', 0xe8493c, '#ffd23f', '#1d2433');
      return;
    case 'tacos':
      truck(p, 'TACOS', 0x22a898, '#fffdf7', '#c23a2c');
      return;
    case 'iceCream':
      truck(p, 'ICE CREAM', 0xe79ab4, '#fffdf7', '#b0416b');
      return;
    case 'drinks':
      p.box(2.6, 0.95, 0.8, 0x2f6fe0, 0, 0.48, 0);
      p.box(2.8, 0.08, 1, 0xe9e5da, 0, 0.98, 0);
      for (const x of [-1.25, 1.25]) p.box(0.08, 2.3, 0.08, 0xd9dde3, x, 1.15, 0.3);
      awning(p, 3, 1.5, 2.25, -0.1, 0x2f6fe0);
      for (let k = 0; k < 7; k++)
        p.shape(
          new THREE.CylinderGeometry(0.06, 0.05, 0.2, 6),
          [0xf2bf2e, 0xe8493c, 0x3f9a4c][k % 3],
          -1 + k * 0.32,
          1.12,
          -0.2,
        );
      p.picture(signTexture('COLD DRINKS', '#1d2433', '#7fd0f0'), 2.2, 0.5, 0, 0.5, -0.42);
      return;
    case 'merch':
      canopy(p, 2.6, 0xf2bf2e);
      p.box(2.4, 0.75, 0.6, 0x3a4050, 0, 0.38, -0.8);
      [0xe8493c, 0x2f6fe0, 0xf1ede2, 0x3f9a4c, 0xf2bf2e].forEach((color, k) => {
        p.box(0.36, 0.42, 0.05, color, -0.9 + k * 0.45, 1.3, 0.9);
        p.shape(
          new THREE.SphereGeometry(0.12, 6, 3, 0, 7, 0, 1.6),
          color,
          -0.9 + k * 0.45,
          0.78,
          -0.75,
        );
      });
      bunting(p, 2.6, 1.85, -1.36);
      p.picture(signTexture('TEAM SHOP', '#e8452f', '#fffdf7'), 1.9, 0.48, 0, 0.4, -1.115);
      return;
    case 'toilets':
      for (let k = 0; k < 4; k++) {
        const x = -1.5 + k;
        const color = [0x2f7fc4, 0x2f7fc4, 0x3aa06a, 0x2f7fc4][k];
        p.box(0.9, 1.75, 0.95, color, x, 0.9, 0);
        p.box(0.66, 1.45, 0.04, 0xe3e6ea, x, 0.86, -0.49);
        p.box(0.08, 0.14, 0.05, 0x3a4050, x + 0.22, 0.86, -0.52);
        p.box(0.98, 0.1, 1.03, 0xe3e6ea, x, 1.82, 0);
      }
      return;
    case 'picnic':
      table(p, -1.1, -0.5);
      table(p, 1.1, 0.5);
      p.shape(new THREE.ConeGeometry(1.15, 0.45, 8), 0xe8493c, -1.1, 2.05, -0.5);
      p.box(0.05, 1.9, 0.05, 0xd9dde3, -1.1, 1.0, -0.5);
      p.shape(new THREE.ConeGeometry(1.15, 0.45, 8), 0xf2bf2e, 1.1, 2.05, 0.5);
      p.box(0.05, 1.9, 0.05, 0xd9dde3, 1.1, 1.0, 0.5);
      p.box(0.7, 0.4, 0.5, 0x2b2e36, 0.2, 0.75, 1.7);
      p.box(0.06, 0.55, 0.06, 0x2b2e36, 0, 0.28, 1.7);
      p.box(0.06, 0.55, 0.06, 0x2b2e36, 0.4, 0.28, 1.7);
      return;
    case 'screen': {
      for (const x of [-1.7, 1.7]) {
        for (const z of [-0.25, 0.45]) p.box(0.12, 4.2, 0.12, 0x8b919d, x, 2.1, z);
        for (let k = 0; k < 4; k++)
          p.shape(
            new THREE.BoxGeometry(0.06, 1.2, 0.06),
            0x8b919d,
            x,
            0.6 + k * 1,
            0.1,
            k % 2 ? 0.62 : -0.62,
          );
      }
      p.box(4.3, 2.55, 0.25, 0x2b2f3a, 0, 3.6, 0);
      p.picture(screenTexture(), 4, 2.25, 0, 3.6, -0.13, true);
      p.box(4.5, 0.12, 0.6, 0x8b919d, 0, 2.28, 0.1);
      return;
    }
    case 'camper':
      van(p, 0x4f9e95, 0xe9e5da);
      p.box(0.5, 0.45, 0.5, 0xc44536, 0.4, 0.23, -1.5, 0.3);
      p.box(0.5, 0.45, 0.5, 0xf2bf2e, -0.5, 0.23, -1.6, -0.3);
      return;
    case 'camperRed':
      van(p, 0xcc5140, 0xe9e5da);
      awning(p, 2.4, 1.3, 1.75, -1.4, 0xcc5140);
      for (const x of [-1.15, 1.15]) p.box(0.05, 1.5, 0.05, 0xd9dde3, x, 0.75, -1.95);
      return;
    case 'tentGreen':
    case 'tentOrange': {
      const color = kind === 'tentGreen' ? 0x4f8f4a : 0xe07f30;
      const ridge = new THREE.CylinderGeometry(1.05, 1.05, 2.3, 3, 1);
      p.shape(ridge, color, 0, 0.52, 0, Math.PI / 2, 0, 0);
      p.box(0.5, 0.7, 0.03, 0x2b2620, 0, 0.36, -1.165);
      p.shape(new THREE.IcosahedronGeometry(0.16, 0), 0x6b6f76, 1.5, 0.08, -1.2);
      p.shape(new THREE.ConeGeometry(0.14, 0.34, 5), 0xf08a2b, 1.7, 0.22, -1.0);
      p.shape(new THREE.IcosahedronGeometry(0.16, 0), 0x6b6f76, 1.9, 0.08, -0.9);
      return;
    }
    case 'chalet':
      // A log cabin with a deck, a steep snowy roof and a smoking chimney.
      p.box(3.2, 0.35, 3.0, 0x8d8b84, 0, 0.1, 0);
      for (let k = 0; k < 6; k++)
        p.box(3, 0.27, 2.6, k % 2 ? 0x8a5c38 : 0x7a4f2f, 0, 0.42 + k * 0.27, 0.1);
      p.shape(
        new THREE.CylinderGeometry(1.95, 1.95, 3.3, 3, 1),
        0x6d4529,
        0,
        2.55,
        0.1,
        Math.PI / 2,
        0,
        Math.PI,
      );
      for (const side of [-1, 1]) {
        p.shape(
          new THREE.BoxGeometry(2.55, 0.16, 3.7),
          0xbcc6d3,
          side * 0.98,
          2.93,
          0.1,
          0,
          0,
          side * -1.02,
        );
      }
      p.box(0.62, 1.15, 0.08, 0x4a2f1c, -0.7, 0.9, -1.23);
      for (const x of [0.35, 1.05]) {
        p.box(0.5, 0.5, 0.07, 0xffe6a6, x, 1.2, -1.22);
        p.box(0.62, 0.08, 0.16, 0xc23a2c, x, 0.88, -1.26);
      }
      p.box(0.5, 0.45, 0.07, 0xffe6a6, 0, 2.45, -1.58);
      p.box(3.2, 0.08, 0.9, 0x9a7048, 0, 0.3, -1.75);
      for (const x of [-1.5, -0.5, 0.5, 1.5]) p.box(0.06, 0.5, 0.06, 0x7a4f2f, x, 0.58, -2.15);
      p.box(3.1, 0.06, 0.06, 0x7a4f2f, 0, 0.83, -2.15);
      p.box(0.42, 1.3, 0.42, 0x7f7c76, 0.95, 3.5, 0.6);
      p.box(0.5, 0.12, 0.5, 0xbcc6d3, 0.95, 4.18, 0.6);
      return;
    default:
      canopy(p, 2.4, 0x2f6fe0);
      table(p, 0, 0);
      bunting(p, 2.4, 1.85, -1.26);
  }
}
