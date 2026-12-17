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
import { flatMaterial } from '../materials';
import { foundation } from './foundation';

const GARAGE_HEIGHT = 2.6;
const WALL_COLOR = 0xf4f1ea;
const TRIM_COLOR = 0x2b2f3a;
/** Each bay is this wide; its opening leaves this much wall either side, units. */
const BAY_WIDTH = 2.4;
const BAY_WALL = 0.25;
const BAY_HEIGHT = 1.8;
const INSIDE_COLOR = 0x3b3f4a;
const TEAM_COLORS = [0xff5a4e, 0x3a7bff, 0xffd23f, 0x2ec4b6, 0x9b6bff];
/** The raised shutter shows this much below the top of the opening, units. */
const SHUTTER_DROP = 0.35;
/** Race control on the roof: width share of the garage, height, depth, units. */
const CONTROL_WIDTH_SHARE = 0.4;
const CONTROL_HEIGHT = 1.4;
const CONTROL_DEPTH = 2.2;
const GLASS_COLOR = 0x6cc3e0;
const LANE_COLOR = 0x6b7080;
const LANE_LINE_COLOR = 0xffffff;
const PIT_WALL_HEIGHT = 0.6;
const PIT_WALL_TOP_COLORS = [0xff5a4e, 0xffffff];
/** Length of each colored block along the top of the pit wall, units. */
const PIT_WALL_BLOCK = 1;
const TIRE_COLOR = 0x26282e;
const CART_COLOR = 0xd23a30;
/** Lane surface lift and draw order so it never flickers against the grass. */
const LANE_LIFT = 0.015;
const ABOVE_GRASS = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 };

function block(width: number, height: number, depth: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), flatMaterial(color));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function addGarage(group: THREE.Group, width: number, random: Rng): void {
  const building = block(width, GARAGE_HEIGHT, PIT_GARAGE_DEPTH, WALL_COLOR);
  building.position.set(0, GARAGE_HEIGHT / 2, PIT_GARAGE_DEPTH / 2);
  const trim = block(width + 0.1, 0.25, PIT_GARAGE_DEPTH + 0.1, TRIM_COLOR);
  trim.position.set(0, GARAGE_HEIGHT, PIT_GARAGE_DEPTH / 2);
  group.add(building, trim);

  const bays = Math.floor(width / BAY_WIDTH);
  const first = -((bays - 1) * BAY_WIDTH) / 2;
  for (let i = 0; i < bays; i++) {
    const x = first + i * BAY_WIDTH;
    const opening = block(BAY_WIDTH - BAY_WALL * 2, BAY_HEIGHT, 0.05, INSIDE_COLOR);
    opening.position.set(x, BAY_HEIGHT / 2, -0.01);
    const team = TEAM_COLORS[i % TEAM_COLORS.length];
    const shutter = block(BAY_WIDTH - BAY_WALL * 2, SHUTTER_DROP, 0.06, team);
    shutter.position.set(x, BAY_HEIGHT - SHUTTER_DROP / 2, -0.03);
    const sign = block(BAY_WIDTH - BAY_WALL * 2, 0.3, 0.06, team);
    sign.position.set(x, BAY_HEIGHT + 0.35, -0.03);
    group.add(opening, shutter, sign);
    // Some bays have tyres and a tool cart out in the lane.
    if (random() < 0.6) {
      for (let t = 0; t < 2; t++) {
        const tyre = block(0.55, 0.55, 0.55, TIRE_COLOR);
        tyre.position.set(x - 0.55 + t * 0.65, 0.28, -0.6);
        group.add(tyre);
      }
      const cart = block(0.6, 0.8, 0.45, CART_COLOR);
      cart.position.set(x + 0.7, 0.4, -0.5);
      group.add(cart);
    }
  }

  const controlWidth = width * CONTROL_WIDTH_SHARE;
  const control = block(controlWidth, CONTROL_HEIGHT, CONTROL_DEPTH, WALL_COLOR);
  control.position.set(0, GARAGE_HEIGHT + CONTROL_HEIGHT / 2, CONTROL_DEPTH / 2 + 0.3);
  const glass = block(controlWidth - 0.3, CONTROL_HEIGHT * 0.55, 0.05, GLASS_COLOR);
  glass.position.set(0, GARAGE_HEIGHT + CONTROL_HEIGHT * 0.55, 0.27);
  const controlRoof = block(controlWidth + 0.4, 0.15, CONTROL_DEPTH + 0.6, TRIM_COLOR);
  controlRoof.position.set(0, GARAGE_HEIGHT + CONTROL_HEIGHT, CONTROL_DEPTH / 2);
  group.add(control, glass, controlRoof);
}

function addLaneAndWall(group: THREE.Group, width: number): void {
  const lane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, PIT_LANE_DEPTH),
    flatMaterial(LANE_COLOR, ABOVE_GRASS),
  );
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(0, LANE_LIFT, -PIT_LANE_DEPTH / 2);
  lane.receiveShadow = true;
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 0.12),
    flatMaterial(LANE_LINE_COLOR, { ...ABOVE_GRASS, polygonOffsetUnits: -8 }),
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, LANE_LIFT * 2, -PIT_LANE_DEPTH * 0.55);
  group.add(lane, line);

  const wallZ = -PIT_LANE_DEPTH - PIT_WALL_DEPTH / 2;
  const wall = block(width, PIT_WALL_HEIGHT, PIT_WALL_DEPTH, 0xd9d2c2);
  wall.position.set(0, PIT_WALL_HEIGHT / 2, wallZ);
  group.add(wall);
  const blocks = Math.round(width / PIT_WALL_BLOCK);
  for (let i = 0; i < blocks; i++) {
    const top = block(width / blocks, 0.12, PIT_WALL_DEPTH + 0.04, PIT_WALL_TOP_COLORS[i % 2]);
    top.position.set(-width / 2 + (i + 0.5) * (width / blocks), PIT_WALL_HEIGHT, wallZ);
    group.add(top);
  }
}

export function addPits(
  scene: THREE.Scene,
  pits: PitLayout,
  random: Rng,
  ground: HeightField,
): void {
  const { base, plinth } = foundation(pits, ground);
  if (plinth) scene.add(plinth);
  const group = new THREE.Group();
  addGarage(group, pits.width, random);
  addLaneAndWall(group, pits.width);
  group.position.set(pits.at.x, base, pits.at.z);
  group.rotation.y = pits.turn;
  scene.add(group);
}
