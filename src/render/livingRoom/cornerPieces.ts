// The armchair by the east wall (facing west into the room), the floor lamp
// in the north-east corner with its warm glow, and the potted plant in the
// north-west corner.

import * as THREE from 'three';
import { cloth, grained, wood } from '../textures/interior';
import { createRng } from '../../sim/rng';
import type { MapPoint } from '../../sim/path';
import type { LivingRoomScenery } from '../../sim/themes/livingRoomData';
import type { TrackData } from '../../sim/trackData';
import { worldPoint, worldRect } from './roomPlan';
import { fuse, ellipsoid, matte, part, put, shadowed, shiny, softBox } from '../softShapes';

const CHAIR_LEG_HEIGHT = 1.4;
const CHAIR_BASE_HEIGHT = 4.2;
const CHAIR_ARM_WIDTH = 2.6;
const LAMP_HEIGHT = 26;
/** The lamp's light: brightness and how far it reaches, units. */
const LAMP_INTENSITY = 0.55;
const LAMP_REACH = 90;
const PLANT_SEED = 29;
const PLANT_LEAVES = 11;

type Armchair = NonNullable<LivingRoomScenery['armchair']>;
type Lamp = NonNullable<LivingRoomScenery['floorLamp']>;

export function addArmchair(scene: THREE.Scene, data: TrackData, chair: Armchair): void {
  const area = worldRect(data, chair.rect);
  // The chair's depth runs along x (its back to the east) and its width along z.
  const depth = area.width;
  const width = area.depth;
  const group = new THREE.Group();
  const fabric = cloth(chair.fabric);
  const cushion = cloth(new THREE.Color(chair.fabric).offsetHSL(0, 0, 0.06));
  const legs = wood(0x5b4636, 40);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = part(new THREE.CylinderGeometry(0.42, 0.28, CHAIR_LEG_HEIGHT, 8), legs);
      put(leg, sx * (depth / 2 - 1.2), CHAIR_LEG_HEIGHT / 2, sz * (width / 2 - 1.2), group);
    }
  }
  const seat = CHAIR_LEG_HEIGHT + CHAIR_BASE_HEIGHT;
  put(
    softBox(depth, CHAIR_BASE_HEIGHT, width, 0.8, fabric),
    0,
    CHAIR_LEG_HEIGHT + CHAIR_BASE_HEIGHT / 2,
    0,
    group,
  );
  put(
    softBox(depth - 3.6, 2.6, width - 2 * CHAIR_ARM_WIDTH - 0.2, 1.1, cushion),
    -1.6,
    seat + 1.2,
    0,
    group,
  );
  put(softBox(3.0, 11, width - 0.4, 1.2, fabric), depth / 2 - 1.5, seat + 5.2, 0, group);
  const back = softBox(2.8, 7.6, width - 2 * CHAIR_ARM_WIDTH - 0.6, 1.3, cushion);
  back.rotation.z = 0.12;
  put(back, depth / 2 - 4.0, seat + 5.0, 0, group);
  for (const side of [-1, 1]) {
    const z = side * (width / 2 - CHAIR_ARM_WIDTH / 2);
    put(softBox(depth, 6.0, CHAIR_ARM_WIDTH, 1.1, fabric), 0, seat + 2.0, z, group);
    const roll = part(
      new THREE.CylinderGeometry(CHAIR_ARM_WIDTH / 2 + 0.25, CHAIR_ARM_WIDTH / 2 + 0.25, depth, 16),
      fabric,
    );
    roll.rotation.z = Math.PI / 2;
    put(roll, 0, seat + 5.0, z, group);
  }
  const pillow = softBox(1.6, 4.6, 4.6, 0.8, cloth(0xe2dac8));
  pillow.rotation.set(0.3, 0, 0.25);
  put(pillow, depth / 2 - 5.4, seat + 4.2, 0, group);
  group.position.set(area.x, 0, area.z);
  scene.add(fuse(group));
}

export function addFloorLamp(
  scene: THREE.Scene,
  data: TrackData,
  lamp: Lamp,
  floorY: number,
): void {
  const at = worldPoint(data, lamp.at);
  const group = new THREE.Group();
  const metal = shiny(0x2b2f3a, 80);
  put(part(new THREE.CylinderGeometry(2.6, 2.9, 0.6, 24), metal), 0, 0.3, 0, group);
  put(
    part(new THREE.CylinderGeometry(0.28, 0.28, LAMP_HEIGHT, 8), metal),
    0,
    LAMP_HEIGHT / 2 + 0.3,
    0,
    group,
  );
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 4.8, 5.6, 24, 1, true),
    new THREE.MeshLambertMaterial({ color: 0xfff3c4, emissive: 0x6b5a28, side: THREE.DoubleSide }),
  );
  shade.castShadow = true;
  put(shade, 0, LAMP_HEIGHT + 1.4, 0, group);
  put(
    new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff6d6 }),
    ),
    0,
    LAMP_HEIGHT + 0.2,
    0,
    group,
  );
  const glow = new THREE.PointLight(lamp.glow, LAMP_INTENSITY, LAMP_REACH);
  glow.position.set(0, LAMP_HEIGHT - 2, 0);
  group.add(glow);
  group.position.set(at.x, floorY, at.z);
  scene.add(fuse(group));
}

export function addPottedPlant(
  scene: THREE.Scene,
  data: TrackData,
  at: MapPoint,
  floorY: number,
): void {
  const place = worldPoint(data, at);
  const random = createRng(PLANT_SEED);
  const group = new THREE.Group();
  const clay = grained(matte(0xc96a4a), 'plaster', 3);
  put(part(new THREE.CylinderGeometry(3.6, 2.7, 5.4, 20), clay), 0, 2.7, 0, group);
  const rim = part(new THREE.TorusGeometry(3.6, 0.35, 8, 24), matte(0xb85c3e));
  rim.rotation.x = Math.PI / 2;
  put(rim, 0, 5.35, 0, group);
  const soil = part(new THREE.CircleGeometry(3.3, 20), matte(0x5a4030));
  soil.rotation.x = -Math.PI / 2;
  put(soil, 0, 5.1, 0, group);
  const stem = matte(0x4f8a3a);
  const greens = [0x3f8a4a, 0x4f9a5a, 0x5fae69, 0x478f4f].map((c) => matte(c));
  for (let k = 0; k < PLANT_LEAVES; k++) {
    const angle = (k / PLANT_LEAVES) * Math.PI * 2 + random() * 0.3;
    const tilt = 0.35 + random() * 0.5;
    const length = 6 + random() * 4;
    const frond = new THREE.Group();
    put(part(new THREE.CylinderGeometry(0.12, 0.16, length, 5), stem), 0, length / 2, 0, frond);
    const leaf = ellipsoid(1.7, 0.18, 2.8, greens[k % greens.length], 10);
    leaf.rotation.x = 0.35;
    put(leaf, 0, length + 0.4, 1.8, frond);
    frond.rotation.set(tilt, angle, 0, 'YXZ');
    put(frond, 0, 5.0, 0, group);
  }
  group.position.set(place.x, floorY, place.z);
  scene.add(fuse(shadowed(group)));
}
