// Draws a JSON track's scenery where the sim placed it, standing on the
// ground: trees, rocks, hay bales, tents, the camper and trackside props, the
// weather station, the grandstands and crowds, the pit garage and the
// lakeside, and on a street circuit the palms, lamps, street trees and cafés.
// Everything there is many of is drawn as instanced copies. Only looks and
// the seat pattern are chosen here. Returns the step that animates fans,
// flags, the boat and the weather station.

import * as THREE from 'three';
import { createRng, type Rng } from '../../sim/rng';
import type { Prop, PropKind, Scenery } from '../../sim/scenery';
import type { HeightField } from '../../sim/terrain';
import { createFans, type FanSpot, type FanStyle } from './fans';
import { leafTint, plant, type PlantKind } from './foliage';
import { addCopies, standing, type Copy } from './instances';
import { addLakeside } from './lakeside';
import { createColorBatch } from './colorBatch';
import { addTownProps, type TownPropKind } from './townProps';
import { addPits } from './pits';
import { shapeMaterial, shapeOf } from './shapes';
import { addStall } from './stalls';
import { addCrowd, addGrandstand } from './stands';
import { flag } from './trackside';
import { weatherStation } from './weatherStation';

const DECORATION_SEED = 21;

/** Trees are planted this far into the ground so slopes never show under the trunk, units. */
const TREE_SINK = 0.15;
/** Pines above this height on a mountain carry snow, units. */
const SNOWY_PINES_ABOVE = 9;
/** Which trees grow, repeated for how common they are. */
const PINES: readonly PlantKind[] = ['pineA', 'pineB', 'pineB', 'pineTall'];
const ROUND_TREES: readonly PlantKind[] = ['oakA', 'oakA', 'oakB', 'oakB', 'birch'];
export const CAR_COLORS = [
  0xd9473a, 0x2f6fe0, 0xe9b92c, 0xe6e4dc, 0x3a4050, 0x6fae55, 0xa9b0ba, 0x1f7f78,
];
const flatGround: HeightField = () => 0;

/** A bale with its twine. */
const baleShape = () =>
  shapeOf([
    {
      geometry: new THREE.CylinderGeometry(0.75, 0.75, 1.3, 14),
      color: 0xb98d3a,
      top: 0xd9ae55,
      at: [0, 0.73, 0],
      turn: [0, 0, Math.PI / 2],
      rough: 0.05,
    },
    ...[-0.38, 0.38].map((x) => ({
      geometry: new THREE.CylinderGeometry(0.77, 0.77, 0.05, 14, 1, true),
      color: 0x8a6426,
      at: [x, 0.73, 0] as const,
      turn: [0, 0, Math.PI / 2] as const,
    })),
    ...[-0.655, 0.655].map((x) => ({
      geometry: new THREE.TorusGeometry(0.4, 0.03, 4, 14),
      color: 0x9c7430,
      at: [x, 0.73, 0] as const,
      turn: [0, Math.PI / 2, 0] as const,
    })),
  ]);

/** A small parked hatchback, white where its own color goes; nose toward −z. */
const carShape = () =>
  shapeOf([
    {
      geometry: new THREE.BoxGeometry(1.24, 0.42, 2.5),
      color: 0xdadada,
      top: 0xffffff,
      at: [0, 0.47, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.62, 0.88, 0.42, 4),
      color: 0x3c4653,
      at: [0, 0.88, 0.12],
      turn: [0, Math.PI / 4, 0],
      scale: [0.92, 1, 1.24],
    },
    { geometry: new THREE.BoxGeometry(0.84, 0.05, 1.04), color: 0xffffff, at: [0, 1.1, 0.12] },
    { geometry: new THREE.BoxGeometry(1.28, 0.1, 0.12), color: 0x6a6e76, at: [0, 0.32, -1.24] },
    { geometry: new THREE.BoxGeometry(1.28, 0.1, 0.12), color: 0x6a6e76, at: [0, 0.32, 1.24] },
    ...[-0.45, 0.45].flatMap((x) => [
      {
        geometry: new THREE.BoxGeometry(0.24, 0.12, 0.04),
        color: 0xfff6d8,
        at: [x, 0.52, -1.26] as const,
      },
      {
        geometry: new THREE.BoxGeometry(0.2, 0.12, 0.04),
        color: 0xa8322a,
        at: [x, 0.54, 1.26] as const,
      },
    ]),
    ...[-0.6, 0.6].flatMap((x) =>
      [-0.78, 0.78].flatMap((z) => [
        {
          geometry: new THREE.CylinderGeometry(0.26, 0.26, 0.17, 9),
          color: 0x1f2126,
          at: [x, 0.26, z] as const,
          turn: [0, 0, Math.PI / 2] as const,
        },
        {
          geometry: new THREE.CylinderGeometry(0.13, 0.13, 0.19, 7),
          color: 0xb4b8c0,
          at: [x, 0.26, z] as const,
          turn: [0, 0, Math.PI / 2] as const,
        },
      ]),
    ),
  ]);

/** What a street circuit adds: fans on roofs and boats, and the umbrellas' colors. */
export interface PropExtras {
  fans?: readonly FanSpot[];
  fanStyle?: FanStyle;
  umbrellaColors?: readonly string[];
}

/** Seconds since the scene was built → moves whatever animates. */
type Animation = (time: number) => void;

const TOWN_KINDS: readonly PropKind[] = ['palm', 'lamp', 'streetTree', 'cafe'];

function isTownProp(prop: Prop): prop is Prop & { kind: TownPropKind } {
  return TOWN_KINDS.includes(prop.kind);
}

function addProps(
  scene: THREE.Scene,
  props: readonly Prop[],
  random: Rng,
  animations: Animation[],
  ground: HeightField,
  umbrellaColors?: readonly string[],
): void {
  const plants = new Map<PlantKind, Copy[]>();
  const bales: Copy[] = [];
  const cars: Copy[] = [];
  const camp = createColorBatch();
  const town: (Prop & { kind: TownPropKind })[] = [];
  const grow = (kind: PlantKind, matrix: THREE.Matrix4) => {
    const list = plants.get(kind) ?? [];
    list.push({ matrix, tint: leafTint(random) });
    plants.set(kind, list);
  };
  const oneOf = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  for (const prop of props) {
    const y = ground(prop.at.x, prop.at.z);
    if (isTownProp(prop)) {
      town.push(prop);
      continue;
    }
    const { x, z } = prop.at;
    const animated = (thing: { object: THREE.Object3D; update?: Animation }) => {
      thing.object.position.set(x, y, z);
      thing.object.rotation.y = prop.turn;
      scene.add(thing.object);
      if (thing.update) animations.push(thing.update);
    };
    switch (prop.kind) {
      case 'pine':
        grow(
          y > SNOWY_PINES_ABOVE ? 'pineSnow' : oneOf(PINES),
          standing(x, y - TREE_SINK, z, prop.turn, prop.scale),
        );
        break;
      case 'oak':
        grow(oneOf(ROUND_TREES), standing(x, y - TREE_SINK, z, prop.turn, prop.scale));
        break;
      case 'rock':
        grow(
          random() < 0.5 ? 'stone' : 'stoneB',
          standing(x, y - 0.1 * prop.scale, z, prop.turn, [
            prop.scale * 2,
            prop.scale * (1.5 + random() * 1.1),
            prop.scale * 2,
          ]),
        );
        break;
      case 'hayBale':
        bales.push({ matrix: standing(x, y, z, prop.turn), tint: leafTint(random) });
        break;
      case 'parkedCar':
        cars.push({
          matrix: standing(x, y, z, prop.turn),
          tint: new THREE.Color(oneOf(CAR_COLORS)),
        });
        break;
      case 'tent':
        addStall(
          scene,
          camp,
          prop.color === '#ff5a4e' ? 'tentOrange' : 'tentGreen',
          { at: prop.at, turn: prop.turn },
          y,
        );
        break;
      case 'camper':
        // The camper keeps its square-on look from the reference.
        addStall(scene, camp, 'camper', { at: prop.at, turn: Math.PI }, y);
        break;
      case 'weatherStation':
        animated(weatherStation());
        break;
      case 'flag':
        animated(flag(random));
        break;
    }
  }
  if (town.length > 0) addTownProps(scene, town, ground, umbrellaColors);
  const material = shapeMaterial();
  const options = { castShadow: true, receiveShadow: true, cell: 110 };
  for (const [kind, copies] of plants) addCopies(scene, plant(kind), material, copies, options);
  if (bales.length > 0) addCopies(scene, baleShape(), material, bales, options);
  if (cars.length > 0) addCopies(scene, carShape(), material, cars, options);
  const tents = camp.build();
  if (tents) scene.add(tents);
}

export function addWoodsProps(
  scene: THREE.Scene,
  scenery: Scenery,
  ground: HeightField = flatGround,
  extras: PropExtras = {},
): Animation {
  const random = createRng(DECORATION_SEED);
  const animations: Animation[] = [];
  addProps(scene, scenery.props, random, animations, ground, extras.umbrellaColors);
  const fanSpots: FanSpot[] = [...(extras.fans ?? [])];
  scenery.grandstands.forEach((stand, i) =>
    addGrandstand(scene, stand, i, fanSpots, random, ground),
  );
  for (const crowd of scenery.crowds) addCrowd(scene, crowd, fanSpots, ground);
  if (scenery.pits) fanSpots.push(...addPits(scene, scenery.pits, random, ground));
  if (fanSpots.length > 0) {
    const fans = createFans(fanSpots, random, extras.fanStyle);
    scene.add(fans.object);
    animations.push(fans.update);
  }
  if (scenery.lake) animations.push(addLakeside(scene, scenery.lake));
  return (time) => {
    for (const animate of animations) animate(time);
  };
}
