// Grandstands and fenced crowds for a JSON track, where the sim's scenery
// placed them. Every spectator, seated or standing, goes into one set of
// instanced fans (fans.ts) so they can cheer.

import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../sim/rng';
import {
  GRANDSTAND_ROOF_DEPTH,
  GRANDSTAND_ROOF_EXTRA_WIDTH,
  GRANDSTAND_ROW_DEPTH,
  type CrowdLayout,
  type GrandstandLayout,
} from '../../sim/scenery';
import type { HeightField } from '../../sim/terrain';
import { flatMaterial } from '../materials';
import { cachedTextures, paintedTexture } from '../textures/noise';
import { createColorBatch } from './colorBatch';
import type { FanSpot } from './fans';
import { foundation } from './foundation';

const keep = cachedTextures();

const CONCRETE = 0xb4afa3;
/** Each stand's color: seats, roof and trim, and its lighter shade. */
const STAND_COLORS: readonly (readonly [number, number])[] = [
  [0x2f6fe0, 0x5a90ee],
  [0xe2483a, 0xf07a68],
  [0x1f9a8c, 0x4fbcae],
];
const POST_COLOR = 0xdfe2e7;
const CREAM = 0xf3efe4;
/** Rows of seats: how many, their depth, and each one's rise over the one in front, units. */
const ROWS = 5;
const ROW_DEPTH = 0.96;
const ROW_RISE = 0.52;
/** The first row's middle, in front of the stand's own origin, units. */
const FIRST_ROW = -0.6;
const SEAT_SPACING = 0.62;
const SEAT_FILL_CHANCE = 0.9;
/** A stairway this wide splits the seats every so often, units. */
const AISLE = { every: 6.2, width: 0.7 };
const ROOF_HEIGHT = 5.4;
/** The roof tips up toward the track, radians. */
const ROOF_TILT = 0.06;
const ROOF_THICKNESS = 0.14;
/** Posts along the back, and pennants along the roof's front edge, this far apart, units. */
const POST_SPACING = 4;
const PENNANT_SPACING = 2.6;
const FASCIA_HEIGHT = 0.62;

const FENCE_COLOR = 0xc9ced6;
const FENCE_HEIGHT = 0.9;
const FENCE_POST_SPACING = 2.5;
const FENCE_RAIL = 0.08;
const FENCE_POST = 0.1;
/** Posts reach this far below the rails' base, units. */
const FENCE_POST_FOOT = 0.4;

/** The stand's name along the front of its roof. */
function fasciaTexture(color: string): THREE.Texture {
  return keep(`fascia ${color}`, () =>
    paintedTexture(
      1024,
      64,
      (c, w, h) => {
        c.fillStyle = '#f7f3e8';
        c.fillRect(0, 0, w, h);
        c.fillStyle = color;
        c.fillRect(0, h * 0.74, w, h * 0.14);
        c.font = `bold ${h * 0.56}px Fredoka, "Arial Rounded MT Bold", Arial, sans-serif`;
        c.textBaseline = 'middle';
        c.textAlign = 'center';
        for (let k = 0; k < 4; k++) {
          c.fillStyle = k % 2 ? '#1d2433' : color;
          c.fillText(
            k % 2 ? 'SLOT RACING' : 'RAIL RACERS',
            (k + 0.5) * (w / 4),
            h * 0.4,
            w / 4 - 20,
          );
        }
      },
      { anisotropy: 8 },
    ),
  );
}

/** Builds one stand and adds its seated fans to `fans`. */
export function addGrandstand(
  scene: THREE.Scene,
  stand: GrandstandLayout,
  index: number,
  fans: FanSpot[],
  random: Rng,
  ground: HeightField,
): void {
  // A stand on a roof sits on it; one on the ground gets a plinth if the ground slopes.
  const { base, plinth } =
    stand.elevation > 0 ? { base: stand.elevation, plinth: null } : foundation(stand, ground);
  if (plinth) scene.add(plinth);
  const group = new THREE.Group();
  group.position.set(stand.at.x, base, stand.at.z);
  group.rotation.y = stand.turn;
  const batch = createColorBatch();
  const [color, light] = STAND_COLORS[index % STAND_COLORS.length];
  const half = stand.width / 2;
  const back = FIRST_ROW + (ROWS - 0.5) * ROW_DEPTH;

  // Stairways, evenly spread, with the seats in the blocks between them.
  const blocks = Math.max(1, Math.round(stand.width / AISLE.every));
  const aisles = Array.from(
    { length: blocks - 1 },
    (_, k) => -half + ((k + 1) * stand.width) / blocks,
  );
  const seat = new THREE.Vector3();
  for (let row = 0; row < ROWS; row++) {
    const height = ROW_RISE * (row + 1);
    const z = FIRST_ROW + row * ROW_DEPTH;
    batch.box(stand.width, height, ROW_DEPTH, row % 2 ? CONCRETE : 0xbcb7ab, 0, height / 2, z);
    // A pale edge on every step.
    batch.box(stand.width, 0.04, 0.06, 0xd9d4c6, 0, height, z - ROW_DEPTH / 2 + 0.03);
    for (const aisle of aisles) {
      for (const part of [0, 1]) {
        batch.box(
          AISLE.width,
          ROW_RISE * (0.5 + part * 0.5),
          ROW_DEPTH / 2,
          0xd3cdbd,
          aisle,
          height + ROW_RISE * (0.25 + part * 0.25) - 0.02,
          z + (part - 0.5) * (ROW_DEPTH / 2) + ROW_DEPTH / 4,
        );
      }
    }
    const seats = Math.floor(stand.width / SEAT_SPACING);
    for (let i = 0; i < seats; i++) {
      const x = -half + SEAT_SPACING / 2 + i * SEAT_SPACING;
      if (aisles.some((aisle) => Math.abs(aisle - x) < AISLE.width / 2 + 0.2)) continue;
      const tone = (i + row) % 7 === 0 ? CREAM : (Math.floor(i / 4) + row) % 2 ? color : light;
      batch.box(0.46, 0.07, 0.36, tone, x, height + 0.26, z + 0.1);
      batch.box(0.46, 0.34, 0.06, tone, x, height + 0.44, z + 0.3);
      if (random() >= SEAT_FILL_CHANCE) continue;
      seat.set(x, height, z - 0.12).applyAxisAngle(THREE.Object3D.DEFAULT_UP, stand.turn);
      fans.push({
        x: stand.at.x + seat.x,
        y: base + seat.y,
        z: stand.at.z + seat.z,
        facing: stand.turn,
      });
    }
  }

  // The front wall with its rail, the side walls stepping up, and the back wall.
  const front = FIRST_ROW - ROW_DEPTH / 2;
  batch.box(stand.width + 0.3, 0.95, 0.12, CREAM, 0, 0.47, front - 0.1);
  batch.box(stand.width + 0.3, 0.2, 0.13, color, 0, 0.62, front - 0.105);
  batch.box(stand.width + 0.3, 0.05, 0.05, POST_COLOR, 0, 1.18, front - 0.1);
  for (let x = -half; x <= half + 0.01; x += stand.width / Math.round(stand.width / 1.6)) {
    batch.box(0.045, 0.3, 0.045, POST_COLOR, x, 1.05, front - 0.1);
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < ROWS; row++) {
      const height = ROW_RISE * (row + 1) + 0.55;
      batch.box(
        0.12,
        height,
        ROW_DEPTH,
        CREAM,
        side * (half + 0.06),
        height / 2,
        FIRST_ROW + row * ROW_DEPTH,
      );
      batch.box(
        0.16,
        0.07,
        ROW_DEPTH,
        color,
        side * (half + 0.06),
        height,
        FIRST_ROW + row * ROW_DEPTH,
      );
    }
  }
  const wall = ROW_RISE * ROWS + 1.1;
  batch.box(stand.width + 0.24, wall, 0.14, CREAM, 0, wall / 2, back + 0.07);
  batch.box(stand.width + 0.26, 0.3, 0.16, color, 0, wall - 0.2, back + 0.07);

  // The roof on posts and struts, ribbed underneath, its front edge a sign with pennants on it.
  const roofWidth = stand.width + GRANDSTAND_ROOF_EXTRA_WIDTH;
  const middle = GRANDSTAND_ROW_DEPTH;
  const roofY = (z: number) => ROOF_HEIGHT - (z - middle) * Math.tan(ROOF_TILT);
  const matrix = new THREE.Matrix4();
  const slab = (w: number, h: number, d: number, tint: number, x: number, lift: number) => {
    matrix.makeRotationX(ROOF_TILT).setPosition(x, ROOF_HEIGHT + lift, middle);
    batch.add(new THREE.BoxGeometry(w, h, d), tint, matrix);
  };
  slab(roofWidth, ROOF_THICKNESS, GRANDSTAND_ROOF_DEPTH, color, 0, 0);
  const ribs = Math.round(roofWidth / 1.3);
  for (let k = 0; k <= ribs; k++) {
    const x = -roofWidth / 2 + (k * roofWidth) / ribs;
    slab(0.07, 0.07, GRANDSTAND_ROOF_DEPTH, light, x * 0.995, 0.09);
    slab(0.07, 0.13, GRANDSTAND_ROOF_DEPTH * 0.96, 0xc2c7cf, x * 0.985, -0.12);
  }
  const posts = Math.max(1, Math.round(stand.width / POST_SPACING));
  const strut = new THREE.BoxGeometry(0.09, 3.0, 0.09);
  for (let k = 0; k <= posts; k++) {
    const x = -half + (k * stand.width) / posts;
    const top = roofY(back - 0.15);
    batch.box(0.17, top, 0.17, POST_COLOR, x, top / 2, back - 0.12);
    // Struts reach forward from the post to hold the roof up.
    matrix.makeRotationX(-0.98).setPosition(x, top - 0.95, back - 1.4);
    batch.add(strut, POST_COLOR, matrix);
  }
  const edge = middle - (GRANDSTAND_ROOF_DEPTH / 2) * Math.cos(ROOF_TILT);
  const edgeY = roofY(edge);
  batch.box(roofWidth, FASCIA_HEIGHT, 0.08, CREAM, 0, edgeY - 0.16, edge);
  const pennants = Math.round(roofWidth / PENNANT_SPACING);
  for (let k = 0; k <= pennants; k++) {
    const x = -roofWidth / 2 + 0.1 + (k * (roofWidth - 0.2)) / pennants;
    batch.box(0.035, 0.95, 0.035, POST_COLOR, x, edgeY + 0.5, edge + 0.1);
    matrix.makeRotationZ(-Math.PI / 2).setPosition(x + 0.24, edgeY + 0.8, edge + 0.1);
    batch.add(
      new THREE.ConeGeometry(0.15, 0.46, 3),
      [0xf2bf2e, 0xe8493c, 0x2f6fe0, CREAM][k % 4],
      matrix,
    );
  }
  // Lamps under the roof.
  for (let k = 0; k < blocks * 2; k++) {
    batch.box(
      1.1,
      0.05,
      0.16,
      0xfff3cf,
      -half + ((k + 0.5) * stand.width) / (blocks * 2),
      ROOF_HEIGHT - 0.24,
      middle - 1,
    );
  }
  const mesh = batch.build();
  if (mesh) group.add(mesh);

  const map = fasciaTexture(`#${new THREE.Color(color).getHexString()}`).clone();
  map.repeat.set(Math.max(1, Math.round(roofWidth / 10)) / 1, 1);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(roofWidth, FASCIA_HEIGHT).rotateY(Math.PI),
    new THREE.MeshLambertMaterial({ map, emissive: 0x181818 }),
  );
  sign.position.set(0, edgeY - 0.16, edge - 0.045);
  group.add(sign);
  scene.add(group);
}

/** Builds a crowd's fence and adds its standing fans to `fans`. */
export function addCrowd(
  scene: THREE.Scene,
  crowd: CrowdLayout,
  fans: FanSpot[],
  ground: HeightField,
): void {
  // Every rail and post goes into one shape, so a fence is one draw call.
  const pieces: THREE.BufferGeometry[] = [];
  const section = new THREE.Object3D();
  const piece = (width: number, height: number, depth: number, x: number, y: number): void => {
    const box = new THREE.BoxGeometry(width, height, depth);
    box.translate(x, y, 0);
    box.applyMatrix4(section.matrix);
    pieces.push(box);
  };
  let sincePost = FENCE_POST_SPACING;
  // Behind a street circuit's barrier the crowd needs no fence of its own.
  for (let i = 1; crowd.fenced && i < crowd.fence.length; i++) {
    const a = crowd.fence[i - 1];
    const b = crowd.fence[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    section.position.set(a.x, ground(a.x, a.z), a.z);
    section.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
    section.updateMatrix();
    for (const height of [FENCE_HEIGHT * 0.5, FENCE_HEIGHT]) {
      // A little overlap hides the joins where the fence bends.
      piece(length + FENCE_RAIL, FENCE_RAIL, FENCE_RAIL, length / 2, height);
    }
    if (sincePost >= FENCE_POST_SPACING || i === crowd.fence.length - 1) {
      // Posts reach a little into the ground so they stand on a slope too.
      piece(
        FENCE_POST,
        FENCE_HEIGHT + FENCE_POST_FOOT,
        FENCE_POST,
        0,
        (FENCE_HEIGHT - FENCE_POST_FOOT) / 2,
      );
      sincePost = 0;
    }
    sincePost += length;
  }
  if (pieces.length > 0) {
    const fence = new THREE.Mesh(mergeBufferGeometries(pieces), flatMaterial(FENCE_COLOR));
    fence.castShadow = fence.receiveShadow = true;
    scene.add(fence);
    for (const box of pieces) box.dispose();
  }
  for (const fan of crowd.fans) {
    fans.push({ x: fan.at.x, y: ground(fan.at.x, fan.at.z), z: fan.at.z, facing: fan.facing });
  }
}
