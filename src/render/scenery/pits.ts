// The pit garage by the start: a row of team garages with a small race
// control room on top, the pit lane in front with a few tyres and tool
// carts, and the pit wall along the track. Only for show; no car stops here.

import * as THREE from 'three';
import type { Rng } from '../../sim/rng';
import {
  PIT_GARAGE_DEPTH,
  PIT_LANE_DEPTH,
  PIT_WALL_DEPTH,
  type PitLayout,
} from '../../sim/scenery';
import type { HeightField } from '../../sim/terrain';
import type { Vec2 } from '../../sim/vec';
import { gravelTexture, groundMaterial } from '../textures/ground';
import { createColorBatch, type ColorBatch } from './colorBatch';
import type { FanSpot } from './fans';
import { foundation } from './foundation';

const GARAGE_HEIGHT = 2.6;
const WALL_COLOR = 0xe6e1d4;
const TRIM_COLOR = 0x2b2f3a;
/** Each bay is this wide; its opening leaves this much wall either side, units. */
const BAY_WIDTH = 2.4;
const BAY_WALL = 0.25;
const BAY_HEIGHT = 1.8;
const TEAM_COLORS = [0xff5a4e, 0x3a7bff, 0xffd23f, 0x2ec4b6, 0x9b6bff];
/** Race control on the roof: width share of the garage, height, depth, units. */
const CONTROL_WIDTH_SHARE = 0.4;
const CONTROL_HEIGHT = 1.4;
const CONTROL_DEPTH = 2.2;
const LANE_COLOR = 0x5a5f6b;
const LANE_LINE_COLOR = 0xe9e6dc;
const PIT_WALL_HEIGHT = 0.6;
const PIT_WALL_TOP_COLORS = [0xff5a4e, 0xffffff];
/** Length of each colored block along the top of the pit wall, units. */
const PIT_WALL_BLOCK = 1;
const TIRE_COLOR = 0x26282e;
const CART_COLOR = 0xd23a30;
/** Lane surface lift and draw order so it never flickers against the grass. */
const LANE_LIFT = 0.015;
const ABOVE_GRASS = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 };

/** A garage bay's back wall seen through its open door: tool chest, shelves and a team stripe. */
function addGarage(batch: ColorBatch, width: number, random: Rng, crew: Vec2[]): void {
  const depth = PIT_GARAGE_DEPTH;
  const bays = Math.floor(width / BAY_WIDTH);
  const first = -((bays - 1) * BAY_WIDTH) / 2;
  // Floor, back and roof slab; the front is piers with open bays between them.
  batch.box(width, 0.06, depth, 0x7d828d, 0, 0.03, depth / 2);
  batch.box(width, GARAGE_HEIGHT, 0.14, WALL_COLOR, 0, GARAGE_HEIGHT / 2, depth - 0.07);
  for (const side of [-1, 1]) {
    batch.box(
      0.14,
      GARAGE_HEIGHT,
      depth,
      WALL_COLOR,
      side * (width / 2 - 0.07),
      GARAGE_HEIGHT / 2,
      depth / 2,
    );
  }
  batch.box(
    width,
    GARAGE_HEIGHT - BAY_HEIGHT,
    0.16,
    WALL_COLOR,
    0,
    (GARAGE_HEIGHT + BAY_HEIGHT) / 2,
    0.08,
  );
  batch.box(width + 0.2, 0.22, depth + 0.25, TRIM_COLOR, 0, GARAGE_HEIGHT, depth / 2);
  batch.box(width + 0.1, 0.12, depth + 0.1, 0x59606e, 0, GARAGE_HEIGHT + 0.14, depth / 2);
  for (let i = 0; i < bays; i++) {
    const x = first + i * BAY_WIDTH;
    const team = TEAM_COLORS[i % TEAM_COLORS.length];
    const open = BAY_WIDTH - BAY_WALL * 2;
    batch.box(BAY_WALL * 2, BAY_HEIGHT, 0.2, WALL_COLOR, x + BAY_WIDTH / 2, BAY_HEIGHT / 2, 0.1);
    if (i === 0)
      batch.box(BAY_WALL * 2, BAY_HEIGHT, 0.2, WALL_COLOR, x - BAY_WIDTH / 2, BAY_HEIGHT / 2, 0.1);
    // The rolled-up shutter, the team's name board and its stripe on the back wall.
    for (let k = 0; k < 3; k++) {
      batch.box(open, 0.1, 0.05, k % 2 ? 0xc3c8d0 : 0xa9afba, x, BAY_HEIGHT - 0.06 - k * 0.1, 0.02);
    }
    batch.box(open + 0.1, 0.42, 0.06, team, x, BAY_HEIGHT + 0.36, -0.03);
    batch.box(open * 0.62, 0.1, 0.07, 0xf6f2e6, x, BAY_HEIGHT + 0.4, -0.035);
    batch.box(open * 0.4, 0.05, 0.07, 0xf6f2e6, x, BAY_HEIGHT + 0.27, -0.035);
    batch.box(open, 0.5, 0.05, team, x, 1.2, depth - 0.16);
    batch.box(open * 0.9, 0.5, 0.3, 0x39404f, x, 0.3, depth - 0.35);
    batch.box(0.6, 0.8, 0.4, CART_COLOR, x + open * 0.3, 0.44, depth - 0.9);
    for (let k = 0; k < 3; k++)
      batch.box(0.54, 0.02, 0.02, 0xe6e6e6, x + open * 0.3, 0.3 + k * 0.22, depth - 1.11);
    batch.box(open * 0.8, 0.04, 0.12, 0xfff3cf, x, BAY_HEIGHT - 0.42, depth * 0.45);
    // Tires stacked by the pier, and things left out in the lane.
    for (let k = 0; k < 4; k++) {
      const tire = new THREE.CylinderGeometry(0.27, 0.27, 0.18, 10);
      batch.add(
        tire,
        k % 2 ? 0x33363e : TIRE_COLOR,
        new THREE.Matrix4().makeTranslation(x - open / 2 + 0.1, 0.12 + k * 0.19, -0.35),
      );
    }
    if (random() < 0.7) {
      batch.box(0.5, 0.62, 0.36, CART_COLOR, x + 0.75, 0.42, -0.4);
      batch.box(0.54, 0.05, 0.4, 0x2b2f3a, x + 0.75, 0.75, -0.4);
      batch.box(0.2, 0.14, 0.12, 0xf2bf2e, x + 0.7, 0.85, -0.4);
    }
    crew.push({ x: x - 0.25, z: -0.75 });
    if (random() < 0.6) crew.push({ x: x + 0.35, z: 0.9 });
  }

  // Race control on the roof: windows all round, a balcony, aerials and a clock.
  const wide = width * CONTROL_WIDTH_SHARE;
  const y = GARAGE_HEIGHT + 0.2;
  const back = CONTROL_DEPTH / 2 + 0.55;
  batch.box(wide, CONTROL_HEIGHT, CONTROL_DEPTH, WALL_COLOR, 0, y + CONTROL_HEIGHT / 2, back);
  batch.box(
    wide + 0.04,
    CONTROL_HEIGHT * 0.5,
    CONTROL_DEPTH + 0.04,
    0x3c6076,
    0,
    y + CONTROL_HEIGHT * 0.58,
    back,
  );
  const panes = Math.max(3, Math.round(wide / 0.9));
  for (let k = 0; k <= panes; k++) {
    batch.box(
      0.06,
      CONTROL_HEIGHT * 0.52,
      CONTROL_DEPTH + 0.08,
      WALL_COLOR,
      -wide / 2 + (k * wide) / panes,
      y + CONTROL_HEIGHT * 0.58,
      back,
    );
  }
  batch.box(
    wide + 0.6,
    0.14,
    CONTROL_DEPTH + 0.8,
    TRIM_COLOR,
    0,
    y + CONTROL_HEIGHT + 0.05,
    back - 0.1,
  );
  batch.box(
    wide + 0.4,
    0.22,
    0.05,
    CART_COLOR,
    0,
    y + CONTROL_HEIGHT - 0.12,
    back - CONTROL_DEPTH / 2 - 0.03,
  );
  const rail = 0.12;
  for (let x = -width / 2 + 0.1; x <= width / 2; x += 0.8) {
    batch.box(0.04, 0.5, 0.04, 0xd9dde3, x, y + 0.2, rail);
  }
  batch.box(width - 0.1, 0.05, 0.05, 0xd9dde3, 0, y + 0.45, rail);
  batch.box(0.05, 1.5, 0.05, 0xd9dde3, wide / 2 - 0.3, y + CONTROL_HEIGHT + 0.8, back + 0.4);
  batch.box(0.6, 0.04, 0.04, 0xd9dde3, wide / 2 - 0.3, y + CONTROL_HEIGHT + 1.3, back + 0.4);
  const dish = new THREE.SphereGeometry(0.4, 10, 5, 0, Math.PI * 2, 0, 1.1);
  batch.add(
    dish,
    0xdfe3e8,
    new THREE.Matrix4()
      .makeRotationX(2.2)
      .setPosition(-wide / 2 + 0.6, y + CONTROL_HEIGHT + 0.6, back),
  );
  for (const x of [-width * 0.36, width * 0.36]) {
    batch.box(0.9, 0.5, 0.7, 0xb7bdc6, x, y + 0.22, depth * 0.62);
    batch.box(0.7, 0.04, 0.5, 0x4a505e, x, y + 0.48, depth * 0.62);
  }
}

function addLaneAndWall(batch: ColorBatch, group: THREE.Group, width: number): void {
  const lane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, PIT_LANE_DEPTH),
    groundMaterial(
      {
        map: gravelTexture(LANE_COLOR),
        tile: 5,
        dark: [0.9, 0.9, 0.92],
        light: [1.05, 1.05, 1.05],
        patch: 9,
      },
      ABOVE_GRASS,
    ),
  );
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(0, LANE_LIFT, -PIT_LANE_DEPTH / 2);
  lane.receiveShadow = true;
  group.add(lane);
  const paint = (w: number, d: number, x: number, z: number, color = LANE_LINE_COLOR) =>
    batch.box(w, 0.012, d, color, x, LANE_LIFT + 0.012, z);
  paint(width, 0.09, 0, -PIT_LANE_DEPTH * 0.58);
  const bays = Math.floor(width / BAY_WIDTH);
  for (let i = 0; i < bays; i++) {
    // A painted box in front of each garage.
    const x = -((bays - 1) * BAY_WIDTH) / 2 + i * BAY_WIDTH;
    const team = TEAM_COLORS[i % TEAM_COLORS.length];
    for (const side of [-0.8, 0.8]) paint(0.07, 1.05, x + side, -0.72, team);
    paint(1.67, 0.07, x, -1.24, team);
  }

  const wallZ = -PIT_LANE_DEPTH - PIT_WALL_DEPTH / 2;
  batch.box(width, PIT_WALL_HEIGHT, PIT_WALL_DEPTH, 0xb9b3a5, 0, PIT_WALL_HEIGHT / 2, wallZ);
  const blocks = Math.round(width / PIT_WALL_BLOCK);
  for (let i = 0; i < blocks; i++) {
    const x = -width / 2 + (i + 0.5) * (width / blocks);
    batch.box(
      width / blocks,
      0.12,
      PIT_WALL_DEPTH + 0.04,
      PIT_WALL_TOP_COLORS[i % 2],
      x,
      PIT_WALL_HEIGHT,
      wallZ,
    );
  }
  // A timing stand at the wall: a canopy over screens and stools.
  for (const x of [-width * 0.24, width * 0.24]) {
    for (const side of [-0.7, 0.7])
      batch.box(0.05, 1.7, 0.05, 0xd9dde3, x + side, 0.85, wallZ + 0.5);
    batch.box(1.6, 0.07, 0.8, CART_COLOR, x, 1.72, wallZ + 0.36);
    batch.box(1.3, 0.34, 0.06, 0x20242e, x, 1.05, wallZ + 0.24);
    for (const k of [-0.42, 0, 0.42]) {
      batch.box(
        0.36,
        0.24,
        0.02,
        [0x57b7e0, 0x7bd389, 0xffd23f][Math.round((k + 0.42) / 0.42)],
        x + k,
        1.05,
        wallZ + 0.28,
      );
      batch.box(0.2, 0.05, 0.2, 0x2b2f3a, x + k, 0.55, wallZ + 0.72);
      batch.box(0.05, 0.55, 0.05, 0xb7bdc6, x + k, 0.28, wallZ + 0.72);
    }
  }
}

/** Builds the pits and returns where the crews stand. */
export function addPits(
  scene: THREE.Scene,
  pits: PitLayout,
  random: Rng,
  ground: HeightField,
): FanSpot[] {
  const { base, plinth } = foundation(pits, ground);
  if (plinth) scene.add(plinth);
  const group = new THREE.Group();
  const batch = createColorBatch();
  const crew: Vec2[] = [];
  addGarage(batch, pits.width, random, crew);
  addLaneAndWall(batch, group, pits.width);
  const mesh = batch.build();
  if (mesh) group.add(mesh);
  group.position.set(pits.at.x, base, pits.at.z);
  group.rotation.y = pits.turn;
  scene.add(group);
  const spot = new THREE.Vector3();
  return crew.map((c) => {
    spot.set(c.x, 0, c.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, pits.turn);
    return { x: pits.at.x + spot.x, y: base + 0.03, z: pits.at.z + spot.z, facing: pits.turn };
  });
}
