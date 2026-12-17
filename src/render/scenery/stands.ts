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
  GRANDSTAND_ROWS,
  type CrowdLayout,
  type GrandstandLayout,
} from '../../sim/scenery';
import type { HeightField } from '../../sim/terrain';
import { flatMaterial } from '../materials';
import type { FanSpot } from './fans';
import { foundation } from './foundation';

const STAND_COLOR = 0xd9d2c2;
const ROOF_COLORS = [0x3a7bff, 0xff5a4e];
const POST_COLOR = 0xffffff;
/** Each row is this much taller than the one in front, units. */
const ROW_RISE = 0.7;
const SEAT_SPACING = 1.0;
const SEAT_FILL_CHANCE = 0.85;
const ROOF_HEIGHT = 5.2;
/** The roof's posts stand this far behind the front row, units. */
const POST_DEPTH = 4.4;
/** Banner along the front of the roof: depth below the roof and color, units. */
const BANNER_HEIGHT = 0.7;
const BANNER_COLOR = 0xffffff;
const BANNER_STRIPE_COLOR = 0xff5a4e;

const FENCE_COLOR = 0xf4f4f4;
const FENCE_HEIGHT = 0.9;
const FENCE_POST_SPACING = 2.5;
const FENCE_RAIL = 0.08;
const FENCE_POST = 0.1;
/** Posts reach this far below the rails' base, units. */
const FENCE_POST_FOOT = 0.4;

function block(width: number, height: number, depth: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), flatMaterial(color));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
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
  const seats = Math.floor(stand.width / SEAT_SPACING);
  const seat = new THREE.Vector3();
  for (let row = 0; row < GRANDSTAND_ROWS; row++) {
    const height = ROW_RISE + row * ROW_RISE;
    const z = row * GRANDSTAND_ROW_DEPTH;
    const step = block(stand.width, height, GRANDSTAND_ROW_DEPTH, STAND_COLOR);
    step.position.set(0, height / 2, z);
    group.add(step);
    for (let i = 0; i < seats; i++) {
      if (random() >= SEAT_FILL_CHANCE) continue;
      seat.set(-stand.width / 2 + SEAT_SPACING / 2 + i * SEAT_SPACING, height, z);
      seat.applyAxisAngle(THREE.Object3D.DEFAULT_UP, stand.turn);
      fans.push({
        x: stand.at.x + seat.x,
        y: base + seat.y,
        z: stand.at.z + seat.z,
        facing: stand.turn,
      });
    }
  }
  const roofWidth = stand.width + GRANDSTAND_ROOF_EXTRA_WIDTH;
  const roof = block(
    roofWidth,
    0.25,
    GRANDSTAND_ROOF_DEPTH,
    ROOF_COLORS[index % ROOF_COLORS.length],
  );
  roof.position.set(0, ROOF_HEIGHT, GRANDSTAND_ROW_DEPTH);
  group.add(roof);
  const roofFront = GRANDSTAND_ROW_DEPTH - GRANDSTAND_ROOF_DEPTH / 2;
  const banner = block(roofWidth, BANNER_HEIGHT, 0.1, BANNER_COLOR);
  banner.position.set(0, ROOF_HEIGHT - BANNER_HEIGHT / 2, roofFront);
  const stripe = block(roofWidth, BANNER_HEIGHT * 0.3, 0.12, BANNER_STRIPE_COLOR);
  stripe.position.set(0, ROOF_HEIGHT - BANNER_HEIGHT / 2, roofFront);
  group.add(banner, stripe);
  for (const side of [-1, 1]) {
    const post = block(0.3, ROOF_HEIGHT, 0.3, POST_COLOR);
    post.position.set((side * stand.width) / 2, ROOF_HEIGHT / 2, POST_DEPTH);
    group.add(post);
  }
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
