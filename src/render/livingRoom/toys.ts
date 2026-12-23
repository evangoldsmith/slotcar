// The toys around the track: the toy box with its lid open and a ball and
// blocks inside, the teddy bear sitting on the rug watching the race, and a
// few 2 × 4 building bricks dropped on the rug.

import * as THREE from 'three';
import { cloth, fur } from '../textures/interior';
import { createRng } from '../../sim/rng';
import type { LivingRoomScenery } from '../../sim/themes/livingRoomData';
import type { TrackData } from '../../sim/trackData';
import { worldPoint, worldRect } from './roomPlan';
import { fuse, ellipsoid, matte, part, put, shadowed, shiny, softBox } from '../softShapes';

const TOY_BOX_HEIGHT = 6.4;
/** The lid is hinged at the back and stands open this far, radians. */
const LID_OPEN = 1.15;
const TOY_BOX_TURN = 0.08;
const BLOCK_SEED = 41;
/** Brick size, units: length, height, width, and its studs' spacing. */
const BRICK_LENGTH = 3.2;
const BRICK_HEIGHT = 1.15;
const BRICK_WIDTH = 1.6;
const STUD_SPACING = 0.8;
const DEGREES = Math.PI / 180;

type ToyBox = NonNullable<LivingRoomScenery['toyBox']>;
type Bear = NonNullable<LivingRoomScenery['teddyBear']>;

export function addToyBox(scene: THREE.Scene, data: TrackData, box: ToyBox): void {
  const area = worldRect(data, box.rect);
  const { width, depth } = area;
  const height = TOY_BOX_HEIGHT;
  const random = createRng(BLOCK_SEED);
  const group = new THREE.Group();
  const paint = shiny(box.color, 40);
  put(softBox(width, height, depth, 0.4, paint), 0, height / 2, 0, group);
  put(
    part(new THREE.BoxGeometry(width + 0.1, 0.8, depth + 0.1), shiny(box.trim, 40)),
    0,
    height - 1.4,
    0,
    group,
  );
  put(
    part(new THREE.BoxGeometry(width - 0.9, 0.2, depth - 0.9), matte(0x2b2f3a)),
    0,
    height - 0.3,
    0,
    group,
  );
  const lid = new THREE.Group();
  put(softBox(width + 0.3, 0.7, depth + 0.3, 0.3, paint), 0, 0, (depth + 0.3) / 2, lid);
  lid.position.set(0, height + 0.1, -depth / 2);
  lid.rotation.x = -LID_OPEN;
  group.add(lid);
  // A beach ball and three tumbled blocks poking out of the top.
  const ball = new THREE.Group();
  const segments = 6;
  const colors = [0xe63946, 0xffffff, 0x3a7bff, 0xffffff, 0xffd23f, 0xffffff];
  for (let k = 0; k < segments; k++) {
    const wedge = new THREE.SphereGeometry(
      1.5,
      6,
      12,
      (k / segments) * Math.PI * 2,
      (Math.PI * 2) / segments,
    );
    ball.add(part(wedge, shiny(colors[k], 70)));
  }
  ball.rotation.set(0.4, 0, 0.3);
  put(ball, -1.8, height + 0.3, 0.6, group);
  const blocks: [number, number, number, number][] = [
    [1.6, 0.3, -0.8, 0x3a7bff],
    [2.6, 0.9, 1.4, 0x4f9a5a],
    [0.6, 0.6, 1.8, 0xf08c3a],
  ];
  for (const [x, y, z, color] of blocks) {
    const block = softBox(1.7, 1.7, 1.7, 0.2, shiny(color, 40));
    block.rotation.set(random(), random(), random());
    put(block, x, height + y, z, group);
  }
  group.position.set(area.x, 0, area.z);
  group.rotation.y = TOY_BOX_TURN;
  scene.add(fuse(group));
}

export function addTeddyBear(scene: THREE.Scene, data: TrackData, bear: Bear): void {
  const at = worldPoint(data, bear.at);
  const group = new THREE.Group();
  const coat = fur(bear.fur);
  const light = fur(new THREE.Color(bear.fur).lerp(new THREE.Color(0xffffff), 0.45));
  const pad = cloth(new THREE.Color(bear.fur).lerp(new THREE.Color(0xffffff), 0.3));
  const dark = shiny(0x1d1a18, 120);
  const blob = (
    rx: number,
    ry: number,
    rz: number,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) => put(ellipsoid(rx, ry, rz, m, 20), x, y, z, group);
  blob(2.1, 2.5, 1.8, coat, 0, 2.6, 0);
  blob(1.35, 1.6, 0.5, light, 0, 2.5, 1.45);
  blob(1.75, 1.6, 1.6, coat, 0, 5.8, 0.1);
  blob(0.85, 0.65, 0.75, light, 0, 5.4, 1.45);
  blob(0.32, 0.22, 0.2, dark, 0, 5.72, 2.12);
  const mouth = part(new THREE.TorusGeometry(0.22, 0.04, 6, 12, Math.PI), matte(0x3a2a20));
  mouth.rotation.z = Math.PI;
  put(mouth, 0, 5.28, 2.12, group);
  // A stitched seam down the tummy.
  put(part(new THREE.BoxGeometry(0.06, 2.0, 0.06), matte(0x8a5a32)), 0, 2.6, 1.93, group);
  for (const side of [-1, 1]) {
    blob(0.2, 0.2, 0.14, dark, side * 0.62, 6.3, 1.5);
    blob(0.06, 0.06, 0.04, matte(0xffffff), side * 0.62 + 0.06, 6.38, 1.63);
    blob(0.62, 0.62, 0.32, coat, side * 1.35, 7.15, -0.05);
    blob(0.36, 0.36, 0.2, light, side * 1.35, 7.12, 0.18);
    blob(0.6, 1.35, 0.62, coat, side * 1.95, 3.0, 0.5).rotation.set(0.5, 0, side * 0.55);
    blob(0.42, 0.3, 0.42, pad, side * 2.45, 2.0, 1.1);
    blob(0.85, 0.85, 1.55, coat, side * 1.1, 0.85, 1.7).rotation.y = side * 0.25;
    blob(0.6, 0.72, 0.18, pad, side * 1.45, 0.95, 3.15).rotation.y = side * 0.25;
  }
  // A red bow at the neck.
  const bow = shiny(bear.bow, 60);
  blob(0.28, 0.28, 0.24, bow, 0, 4.35, 1.55);
  for (const side of [-1, 1]) {
    const loop = part(new THREE.ConeGeometry(0.42, 0.9, 12), bow);
    loop.rotation.z = (side * Math.PI) / 2;
    loop.scale.set(1, 1, 0.6);
    put(loop, side * 0.55, 4.35, 1.5, group);
    const tail = part(new THREE.BoxGeometry(0.22, 0.7, 0.06), bow);
    tail.rotation.z = side * 0.35;
    put(tail, side * 0.22, 3.95, 1.62, group);
  }
  group.position.set(at.x, 0, at.z);
  // Sits facing north, turned a little toward the middle of the room.
  group.rotation.y = Math.PI + 0.35;
  scene.add(fuse(shadowed(group)));
}

export function addBricks(
  scene: THREE.Scene,
  data: TrackData,
  bricks: LivingRoomScenery['bricks'],
): void {
  for (const brick of bricks) {
    const at = worldPoint(data, brick.at);
    const plastic = shiny(brick.color, 70);
    const group = new THREE.Group();
    put(
      part(new THREE.BoxGeometry(BRICK_LENGTH, BRICK_HEIGHT, BRICK_WIDTH), plastic),
      0,
      BRICK_HEIGHT / 2,
      0,
      group,
    );
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 2; j++) {
        const stud = part(new THREE.CylinderGeometry(0.26, 0.26, 0.24, 12), plastic);
        put(stud, (i - 1.5) * STUD_SPACING, BRICK_HEIGHT + 0.12, (j - 0.5) * STUD_SPACING, group);
      }
    }
    group.position.set(at.x, 0, at.z);
    group.rotation.y = brick.turn * DEGREES;
    scene.add(fuse(group));
  }
}
