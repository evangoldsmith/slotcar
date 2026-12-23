// The roadside diner: a streamlined chrome-and-red building with a rounded
// front, booth windows and a neon sign, a forecourt with old petrol pumps
// under a canopy, parked cars, the water tower and a wind pump.

import * as THREE from 'three';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import type { DesertScenery } from '../../sim/themes/desertData';
import { createColorBatch } from '../scenery/colorBatch';
import { cachedTextures, paintedTexture } from '../textures/noise';

const keep = cachedTextures();
const RED = 0xc8382e;
const CREAM = 0xe6d7ae;
const CHROME = 0xb4bcc6;
const DARK = 0x3b4352;
const POST = 0x5b6272;

function signTexture(text: string): THREE.Texture {
  return keep(`sign ${text}`, () =>
    paintedTexture(
      512,
      192,
      (c, w, h) => {
        c.fillStyle = '#a92a22';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#7d1c18';
        c.fillRect(0, h * 0.74, w, h * 0.26);
        c.strokeStyle = '#ffe9b0';
        c.lineWidth = 8;
        c.strokeRect(12, 12, w - 24, h - 24);
        for (let k = 0; k < 26; k++) {
          c.fillStyle = k % 2 ? '#ffd35a' : '#fff6d8';
          for (const y of [12, h - 12]) {
            c.beginPath();
            c.arc(16 + (k * (w - 32)) / 25, y, 6, 0, 7);
            c.fill();
          }
        }
        c.font = 'bold 118px Fredoka, "Arial Rounded MT Bold", Arial, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 12;
        c.strokeStyle = '#5a120f';
        c.strokeText(text, w / 2, h * 0.46, w - 70);
        c.fillStyle = '#fff3d2';
        c.fillText(text, w / 2, h * 0.46, w - 70);
        c.font = 'bold 30px Arial, sans-serif';
        c.fillStyle = '#ffd35a';
        c.fillText('BURGERS · SHAKES · OPEN 24H', w / 2, h * 0.83, w - 60);
      },
      { repeat: false },
    ),
  );
}

/** The long side: booth windows between chrome strips, over red panels. */
function wallTexture(): THREE.Texture {
  return keep('diner wall', () =>
    paintedTexture(256, 256, (c, w, h) => {
      c.fillStyle = '#d6c9a4';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#b1352c';
      c.fillRect(0, h * 0.66, w, h * 0.34);
      for (let k = 0; k < 4; k++) {
        const y = h * (0.7 + k * 0.07);
        c.fillStyle = '#e2e6ea';
        c.fillRect(0, y, w, 5);
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.fillRect(0, y + 5, w, 2);
      }
      c.fillStyle = '#9aa3ae';
      c.fillRect(20, h * 0.2, w - 40, h * 0.45);
      const glass = c.createLinearGradient(0, h * 0.2, w, h * 0.65);
      glass.addColorStop(0, '#ffe2a0');
      glass.addColorStop(0.5, '#d9a25a');
      glass.addColorStop(1, '#8fc0d8');
      c.fillStyle = glass;
      c.fillRect(28, h * 0.23, w - 56, h * 0.39);
      // A booth inside, and people-shaped shadows.
      c.fillStyle = '#8f2a24';
      c.fillRect(44, h * 0.49, 40, h * 0.13);
      c.fillRect(w - 84, h * 0.49, 40, h * 0.13);
      c.fillStyle = '#5a3a28';
      c.fillRect(100, h * 0.52, 56, 8);
      c.fillStyle = 'rgba(60,36,26,0.75)';
      for (const x of [70, w - 70]) {
        c.beginPath();
        c.arc(x, h * 0.38, 11, 0, 7);
        c.fill();
        c.fillRect(x - 13, h * 0.42, 26, h * 0.12);
      }
      c.fillStyle = 'rgba(255,255,255,0.28)';
      c.beginPath();
      c.moveTo(60, h * 0.62);
      c.lineTo(120, h * 0.23);
      c.lineTo(150, h * 0.23);
      c.lineTo(90, h * 0.62);
      c.fill();
      c.fillStyle = '#e2e6ea';
      c.fillRect(0, h * 0.14, w, 7);
    }),
  );
}

/** Adds the diner and what stands round it; returns the step that turns the wind pump. */
export function addDiner(
  scene: THREE.Scene,
  data: TrackData,
  desert: DesertScenery,
): (time: number) => void {
  const diner = desert.diner;
  if (!diner) return () => {};
  const at = mapToWorld(data, diner.center);
  const width = diner.size[0] * data.map.scale;
  const depth = diner.size[1] * data.map.scale;
  const batch = createColorBatch();
  const place = (x: number, y: number, z: number) =>
    new THREE.Matrix4().makeTranslation(at.x + x, y, at.z + z);

  // Walls with rounded ends: a box between two half cylinders.
  const round = depth / 2;
  const straight = Math.max(1, width - depth);
  const wall = new THREE.MeshLambertMaterial({ map: wallTexture() });
  const long = new THREE.PlaneGeometry(straight, 2.9);
  const bays = Math.max(1, Math.round(straight / 2.2));
  for (const side of [-1, 1]) {
    const geometry = long.clone();
    const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * bays);
    const mesh = new THREE.Mesh(geometry, wall);
    mesh.position.set(at.x, 1.55, at.z + side * round);
    mesh.rotation.y = side > 0 ? 0 : Math.PI;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    const end = new THREE.CylinderGeometry(
      round,
      round,
      2.9,
      20,
      1,
      true,
      side > 0 ? 0 : Math.PI,
      Math.PI,
    );
    const euv = end.getAttribute('uv') as THREE.BufferAttribute;
    const around = Math.max(2, Math.round((Math.PI * round) / 2.2));
    for (let k = 0; k < euv.count; k++) euv.setX(k, euv.getX(k) * around);
    const cap = new THREE.Mesh(end, wall);
    cap.position.set(at.x + (side * straight) / 2, 1.55, at.z);
    cap.castShadow = cap.receiveShadow = true;
    scene.add(cap);
  }
  /** A slab in the building's outline, `out` wider all round. */
  const slab = (out: number, y: number, height: number, color: number) => {
    batch.box(straight, height, depth + out * 2, color, at.x, y, at.z);
    for (const side of [-1, 1]) {
      batch.add(
        new THREE.CylinderGeometry(
          round + out,
          round + out,
          height,
          20,
          1,
          false,
          side > 0 ? 0 : Math.PI,
          Math.PI,
        ),
        color,
        place((side * straight) / 2, y, 0),
      );
    }
  };
  slab(0.18, 0.06, 0.22, 0x9a8f7c);
  slab(0.42, 3.06, 0.2, RED);
  slab(0.46, 3.2, 0.09, CHROME);
  slab(0.3, 3.33, 0.18, CREAM);
  slab(0.05, 3.45, 0.1, 0x8a8272);
  // On the roof: air conditioning, a vent and a giant milkshake.
  batch.box(1.4, 0.7, 1, 0xb9bdc2, at.x - straight * 0.3, 3.85, at.z - 0.4);
  batch.box(0.9, 0.05, 0.7, 0x4a505e, at.x - straight * 0.3, 4.22, at.z - 0.4);
  batch.add(
    new THREE.CylinderGeometry(0.16, 0.16, 0.9, 8),
    CHROME,
    place(-straight * 0.1, 3.9, 0.7),
  );
  batch.add(new THREE.ConeGeometry(0.28, 0.2, 8), CHROME, place(-straight * 0.1, 4.45, 0.7));
  batch.add(
    new THREE.CylinderGeometry(0.62, 0.42, 1.5, 12),
    0xe58bb0,
    place(straight * 0.28, 4.25, 0),
  );
  batch.add(
    new THREE.SphereGeometry(0.62, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    0xe6e0d2,
    place(straight * 0.28, 5, 0),
  );
  batch.add(new THREE.SphereGeometry(0.16, 8, 6), RED, place(straight * 0.28, 5.68, 0));
  batch.add(
    new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6),
    RED,
    place(straight * 0.28 + 0.3, 5.6, 0.1).multiply(new THREE.Matrix4().makeRotationZ(-0.3)),
  );

  // The door in the rounded end facing the road, under an awning.
  const front = straight / 2 + round;
  batch.box(0.12, 2.1, 1.3, CHROME, at.x + front - 0.02, 1.1, at.z);
  batch.box(0.14, 1.7, 0.95, 0x5d8ba3, at.x + front, 1.2, at.z);
  batch.box(0.9, 0.1, 1.9, RED, at.x + front + 0.35, 2.4, at.z);
  for (let k = 0; k < 5; k++)
    batch.box(0.92, 0.05, 0.2, 0xe6e0d2, at.x + front + 0.36, 2.46, at.z - 0.76 + k * 0.38);
  batch.box(1.2, 0.12, 2.2, 0x9a8f7c, at.x + front + 0.5, 0.05, at.z);

  // The sign: two faces back to back on a pole with an arrow.
  const px = at.x + width / 2 + 1;
  batch.box(0.26, 4.8, 0.26, POST, px, 2.4, at.z);
  batch.box(0.16, 2.1, 5.2, DARK, px, 5.6, at.z);
  batch.box(0.2, 0.3, 3.4, 0xe0a92c, px, 6.85, at.z - 0.4);
  batch.add(
    new THREE.ConeGeometry(0.42, 0.7, 3),
    0xe0a92c,
    new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(px, 6.85, at.z + 1.6),
  );
  const face = new THREE.MeshLambertMaterial({ map: signTexture(diner.sign), emissive: 0x2a1c14 });
  for (const turn of [Math.PI / 2, -Math.PI / 2]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.9), face);
    sign.position.set(px + Math.sin(turn) * 0.1, 5.6, at.z);
    sign.rotation.y = turn;
    scene.add(sign);
  }

  let wheel: THREE.Group | null = null;
  if (diner.waterTower) {
    const [tx, tz] = [-width / 2 - 1.8, -2];
    const leg = new THREE.CylinderGeometry(0.08, 0.1, 4.3, 6);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        batch.add(
          leg,
          POST,
          place(tx + sx * 1.05, 2, tz + sz * 1.05).multiply(
            new THREE.Matrix4().makeRotationZ(sx * 0.07),
          ),
        );
      }
      for (const y of [1.2, 2.7]) {
        batch.box(2.3, 0.07, 0.07, POST, at.x + tx, y, at.z + tz + sx * 1.05);
        batch.box(0.07, 0.07, 2.3, POST, at.x + tx + sx * 1.05, y, at.z + tz);
      }
    }
    for (let k = 0; k < 4; k++) {
      batch.add(
        new THREE.CylinderGeometry(1.42 - (k % 2) * 0.03, 1.42 - (k % 2) * 0.03, 0.62, 18),
        k % 2 ? 0x9a6b42 : 0xb07c4c,
        place(tx, 4.35 + k * 0.62, tz),
      );
      batch.add(
        new THREE.CylinderGeometry(1.46, 1.46, 0.06, 18),
        DARK,
        place(tx, 4.1 + k * 0.62, tz),
      );
    }
    batch.add(new THREE.ConeGeometry(1.7, 0.95, 18), RED, place(tx, 7.05, tz));
    batch.add(new THREE.CylinderGeometry(0.06, 0.06, 4, 6), CHROME, place(tx, 2, tz));

    // A wind pump beyond it.
    const [wx, wz] = [tx - 3.4, tz + 3.4];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        batch.add(
          new THREE.CylinderGeometry(0.045, 0.07, 7, 5),
          POST,
          place(wx + sx * 0.5, 3.4, wz + sz * 0.5).multiply(
            new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(sz * -0.1, 0, sx * 0.1)),
          ),
        );
      }
    }
    for (const y of [1.5, 3, 4.5]) {
      const wide = 1.7 - y * 0.2;
      batch.box(wide, 0.05, 0.05, POST, at.x + wx, y, at.z + wz + wide / 2);
      batch.box(wide, 0.05, 0.05, POST, at.x + wx, y, at.z + wz - wide / 2);
      batch.box(0.05, 0.05, wide, POST, at.x + wx + wide / 2, y, at.z + wz);
      batch.box(0.05, 0.05, wide, POST, at.x + wx - wide / 2, y, at.z + wz);
    }
    batch.box(1.6, 0.06, 0.06, POST, at.x + wx - 0.7, 6.95, at.z + wz);
    batch.box(0.7, 0.6, 0.04, RED, at.x + wx - 1.6, 6.95, at.z + wz);
    const blades = createColorBatch();
    for (let k = 0; k < 14; k++) {
      const m = new THREE.Matrix4().makeRotationX((k / 14) * Math.PI * 2);
      m.multiply(new THREE.Matrix4().makeTranslation(0, 0.72, 0)).multiply(
        new THREE.Matrix4().makeRotationY(0.5),
      );
      blades.add(new THREE.BoxGeometry(0.03, 0.95, 0.22), k % 2 ? 0xd6d2c6 : 0xb9bfc8, m);
    }
    blades.add(
      new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8),
      RED,
      new THREE.Matrix4().makeRotationZ(Math.PI / 2),
    );
    const mesh = blades.build();
    wheel = new THREE.Group();
    if (mesh) wheel.add(mesh);
    wheel.position.set(at.x + wx + 0.2, 6.95, at.z + wz);
    scene.add(wheel);
  }
  const mesh = batch.build();
  if (mesh) scene.add(mesh);
  return (time) => {
    if (wheel) wheel.rotation.x = time * 1.3;
  };
}
