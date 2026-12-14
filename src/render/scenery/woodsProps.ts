// Draws a JSON track's props where the sim's scenery placed them: pines and
// oaks, hay bales, tents, the camper and the crowd stand. Only colors and the
// crowd's seat pattern are chosen here.

import * as THREE from 'three';
import { createRng, type Rng } from '../../sim/rng';
import {
  GRANDSTAND_ROOF_DEPTH,
  GRANDSTAND_ROOF_EXTRA_WIDTH,
  GRANDSTAND_ROW_DEPTH,
  GRANDSTAND_ROWS,
  type GrandstandLayout,
  type Prop,
} from '../../sim/scenery';
import { flatMaterial } from '../materials';

const DECORATION_SEED = 21;

const TRUNK_COLOR = 0x8a5a3b;
const LEAF_COLORS = [0x4fae5a, 0x62bf5f, 0x3e9a52, 0x7cc95e];
const BALE_COLOR = 0xf0c75a;
const BALE_RADIUS = 0.75;
const BALE_LENGTH = 1.3;
const TENT_RADIUS = 1.3;
const TENT_HEIGHT = 1.8;
const CAMPER_COLOR = 0xffffff;
const CAMPER_WINDOW_COLOR = 0x6cc3e0;

const STAND_COLOR = 0xd9d2c2;
const STAND_ROOF_COLOR = 0x3a7bff;
const STAND_POST_COLOR = 0xffffff;
/** Each row is this much taller than the one in front, units. */
const ROW_RISE = 0.7;
const SEAT_SPACING = 1.4;
const SEAT_FILL_CHANCE = 0.8;
const FAN_COLORS = [0xff5a4e, 0x3a7bff, 0xffd23f, 0xffffff, 0x9b6bff, 0x2ec4b6];
const ROOF_HEIGHT = 5.2;
/** The roof's posts stand this far behind the front row, units. */
const POST_DEPTH = 4.4;

interface Kit {
  trunk: THREE.BufferGeometry;
  pine: THREE.BufferGeometry;
  oak: THREE.BufferGeometry;
  bale: THREE.BufferGeometry;
  trunkMaterial: THREE.Material;
  leafMaterials: THREE.Material[];
  baleMaterial: THREE.Material;
}

function createKit(): Kit {
  const bale = new THREE.CylinderGeometry(BALE_RADIUS, BALE_RADIUS, BALE_LENGTH, 10);
  bale.rotateZ(Math.PI / 2);
  return {
    trunk: new THREE.CylinderGeometry(0.25, 0.32, 1.2, 6),
    pine: new THREE.ConeGeometry(1.6, 3.4, 7),
    oak: new THREE.IcosahedronGeometry(1.5, 0),
    bale,
    trunkMaterial: flatMaterial(TRUNK_COLOR),
    leafMaterials: LEAF_COLORS.map((c) => flatMaterial(c)),
    baleMaterial: flatMaterial(BALE_COLOR),
  };
}

function shadowed<T extends THREE.Object3D>(object: T): T {
  object.traverse((o) => {
    o.castShadow = true;
  });
  return object;
}

function block(width: number, height: number, depth: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), flatMaterial(color));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function propObject(prop: Prop, kit: Kit, random: Rng): THREE.Object3D {
  switch (prop.kind) {
    case 'pine':
    case 'oak': {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(kit.trunk, kit.trunkMaterial);
      trunk.position.y = 0.6;
      const leafMaterial = kit.leafMaterials[Math.floor(random() * kit.leafMaterials.length)];
      const leaves = new THREE.Mesh(prop.kind === 'pine' ? kit.pine : kit.oak, leafMaterial);
      leaves.position.y = 2.6;
      tree.add(trunk, leaves);
      tree.scale.setScalar(prop.scale);
      return tree;
    }
    case 'hayBale': {
      const bale = new THREE.Mesh(kit.bale, kit.baleMaterial);
      bale.position.y = BALE_RADIUS;
      return bale;
    }
    case 'tent': {
      const tent = new THREE.Mesh(
        new THREE.ConeGeometry(TENT_RADIUS, TENT_HEIGHT, 4),
        flatMaterial(prop.color ?? '#ff5a4e'),
      );
      tent.position.y = TENT_HEIGHT / 2;
      return tent;
    }
    case 'camper': {
      const camper = new THREE.Group();
      const body = block(3.6, 1.8, 1.9, CAMPER_COLOR);
      body.position.y = 1.0;
      const window = block(0.9, 0.6, 0.05, CAMPER_WINDOW_COLOR);
      window.position.set(-0.6, 1.3, 0.97);
      camper.add(body, window);
      return camper;
    }
  }
}

function addProps(scene: THREE.Scene, props: readonly Prop[], random: Rng): void {
  const kit = createKit();
  for (const prop of props) {
    // Each prop sits in its own group so the inner y offsets are kept.
    const holder = new THREE.Group();
    holder.add(shadowed(propObject(prop, kit, random)));
    holder.position.set(prop.at.x, 0, prop.at.z);
    // The camper keeps its square-on look from the reference.
    if (prop.kind !== 'camper') holder.rotation.y = prop.turn;
    scene.add(holder);
  }
}

function addGrandstand(scene: THREE.Scene, stand: GrandstandLayout, random: Rng): void {
  const group = new THREE.Group();
  const seats = Math.floor(stand.width / SEAT_SPACING);
  for (let row = 0; row < GRANDSTAND_ROWS; row++) {
    const height = ROW_RISE + row * ROW_RISE;
    const z = row * GRANDSTAND_ROW_DEPTH;
    const step = block(stand.width, height, GRANDSTAND_ROW_DEPTH, STAND_COLOR);
    step.position.set(0, height / 2, z);
    group.add(step);
    for (let seat = 0; seat < seats; seat++) {
      if (random() >= SEAT_FILL_CHANCE) continue;
      const color = FAN_COLORS[Math.floor(random() * FAN_COLORS.length)];
      const fan = block(0.55, 0.75, 0.45, color);
      fan.position.set(-stand.width / 2 + SEAT_SPACING / 2 + seat * SEAT_SPACING, height + 0.37, z);
      group.add(fan);
    }
  }
  const roof = block(
    stand.width + GRANDSTAND_ROOF_EXTRA_WIDTH,
    0.25,
    GRANDSTAND_ROOF_DEPTH,
    STAND_ROOF_COLOR,
  );
  roof.position.set(0, ROOF_HEIGHT, GRANDSTAND_ROW_DEPTH);
  group.add(roof);
  for (const side of [-1, 1]) {
    const post = block(0.3, ROOF_HEIGHT, 0.3, STAND_POST_COLOR);
    post.position.set((side * stand.width) / 2, ROOF_HEIGHT / 2, POST_DEPTH);
    group.add(post);
  }
  group.position.set(stand.at.x, 0, stand.at.z);
  scene.add(group);
}

export function addWoodsProps(
  scene: THREE.Scene,
  props: readonly Prop[],
  grandstand: GrandstandLayout | null,
): void {
  const random = createRng(DECORATION_SEED);
  addProps(scene, props, random);
  if (grandstand) addGrandstand(scene, grandstand, random);
}
