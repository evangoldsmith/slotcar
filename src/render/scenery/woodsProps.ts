// Draws a JSON track's scenery where the sim placed it, standing on the
// ground: trees, rocks, hay bales, tents, the camper and trackside props, the
// weather station, the grandstands and crowds, the pit garage and the
// lakeside. Only colors and the seat pattern are chosen here. Returns the
// step that animates fans, flags, the boat and the weather station.

import * as THREE from 'three';
import { createRng, type Rng } from '../../sim/rng';
import type { Prop, Scenery } from '../../sim/scenery';
import type { HeightField } from '../../sim/terrain';
import { flatMaterial } from '../materials';
import { createFans, type FanSpot } from './fans';
import { addLakeside } from './lakeside';
import { addPits } from './pits';
import { addCrowd, addGrandstand } from './stands';
import { flag, parkedCar } from './trackside';
import { weatherStation } from './weatherStation';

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
const ROCK_COLORS = [0x8a939e, 0x9aa1aa, 0x7d858f];
/** Rocks sit this share of their size above the ground, the rest buried, units per unit of size. */
const ROCK_LIFT = 0.3;
/** Trees are planted this far into the ground so slopes never show under the trunk, units. */
const TREE_SINK = 0.15;
const flatGround: HeightField = () => 0;

interface Kit {
  trunk: THREE.BufferGeometry;
  pine: THREE.BufferGeometry;
  oak: THREE.BufferGeometry;
  bale: THREE.BufferGeometry;
  rock: THREE.BufferGeometry;
  trunkMaterial: THREE.Material;
  leafMaterials: THREE.Material[];
  baleMaterial: THREE.Material;
  rockMaterials: THREE.Material[];
}

function createKit(): Kit {
  const bale = new THREE.CylinderGeometry(BALE_RADIUS, BALE_RADIUS, BALE_LENGTH, 10);
  bale.rotateZ(Math.PI / 2);
  return {
    trunk: new THREE.CylinderGeometry(0.25, 0.32, 1.2, 6),
    pine: new THREE.ConeGeometry(1.6, 3.4, 7),
    oak: new THREE.IcosahedronGeometry(1.5, 0),
    bale,
    rock: new THREE.DodecahedronGeometry(1, 0),
    trunkMaterial: flatMaterial(TRUNK_COLOR),
    leafMaterials: LEAF_COLORS.map((c) => flatMaterial(c)),
    baleMaterial: flatMaterial(BALE_COLOR),
    rockMaterials: ROCK_COLORS.map((c) => flatMaterial(c)),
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

/** Seconds since the scene was built → moves whatever animates. */
type Animation = (time: number) => void;

function propObject(prop: Prop, kit: Kit, random: Rng, animations: Animation[]): THREE.Object3D {
  switch (prop.kind) {
    case 'rock': {
      const rock = new THREE.Mesh(
        kit.rock,
        kit.rockMaterials[Math.floor(random() * kit.rockMaterials.length)],
      );
      rock.scale.set(prop.scale, prop.scale * (0.6 + random() * 0.4), prop.scale);
      rock.rotation.set(random() * 3, 0, random() * 3);
      rock.position.y = prop.scale * ROCK_LIFT;
      return rock;
    }
    case 'weatherStation': {
      const station = weatherStation();
      animations.push(station.update);
      return station.object;
    }
    case 'flag': {
      const pole = flag(random);
      if (pole.update) animations.push(pole.update);
      return pole.object;
    }
    case 'parkedCar':
      return parkedCar(random).object;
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
      tree.position.y = -TREE_SINK;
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

function addProps(
  scene: THREE.Scene,
  props: readonly Prop[],
  random: Rng,
  animations: Animation[],
  ground: HeightField,
): void {
  const kit = createKit();
  for (const prop of props) {
    // Each prop sits in its own group so the inner y offsets are kept.
    const holder = new THREE.Group();
    holder.add(shadowed(propObject(prop, kit, random, animations)));
    holder.position.set(prop.at.x, ground(prop.at.x, prop.at.z), prop.at.z);
    // The camper keeps its square-on look from the reference.
    if (prop.kind !== 'camper') holder.rotation.y = prop.turn;
    scene.add(holder);
  }
}

export function addWoodsProps(
  scene: THREE.Scene,
  scenery: Scenery,
  ground: HeightField = flatGround,
): Animation {
  const random = createRng(DECORATION_SEED);
  const animations: Animation[] = [];
  addProps(scene, scenery.props, random, animations, ground);
  const fanSpots: FanSpot[] = [];
  scenery.grandstands.forEach((stand, i) =>
    addGrandstand(scene, stand, i, fanSpots, random, ground),
  );
  for (const crowd of scenery.crowds) addCrowd(scene, crowd, fanSpots, ground);
  if (fanSpots.length > 0) {
    const fans = createFans(fanSpots, random);
    scene.add(fans.object);
    animations.push(fans.update);
  }
  if (scenery.pits) addPits(scene, scenery.pits, random, ground);
  if (scenery.lake) animations.push(addLakeside(scene, scenery.lake));
  return (time) => {
    for (const animate of animations) animate(time);
  };
}
