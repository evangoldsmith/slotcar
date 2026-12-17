// A street circuit's small props, drawn as instanced batches: palms with a
// curved trunk and seven drooping fronds, street lamps with a dark pole and a
// warm glowing globe, small trees in stone planters, and café tables under
// striped umbrellas with chairs around them. Each prop's look comes from its
// position and turn, so the same town is drawn every time.

import * as THREE from 'three';
import type { Prop } from '../../sim/scenery';
import { flatMaterial } from '../materials';
import type { Batches } from './batches';

export type TownPropKind = 'palm' | 'lamp' | 'streetTree' | 'cafe';

const PALM_TRUNK_COLOR = 0x9b7653;
const PALM_FROND_COLOR = 0x3e9a52;
const COCONUT_COLOR = 0x6b4a2b;
const PALM_HEIGHT = 3.2;
const PALM_FRONDS = 7;
/** Fronds hang from the top at this angle below level, radians, their middles this far out, units. */
const FROND_DROOP = 0.5;
const FROND_REACH = 0.85;

const LAMP_POLE_COLOR = 0x2b3245;
const LAMP_HEIGHT = 2.6;
const LAMP_GLOBE_COLOR = 0xfff1b8;
const LAMP_GLOW = 0x806a20;

const PLANTER_COLOR = 0xc9b48f;
const STREET_TREE_TRUNK = 0x7a5538;
const STREET_TREE_LEAVES = [0x4fae5a, 0x62bf5f, 0x3e9a52];
const PLANTER_SIZE = 0.9;
const PLANTER_HEIGHT = 0.45;
const STREET_TREE_HEIGHT = 2.1;

const TABLE_COLOR = 0xf4f4f4;
const CHAIR_COLOR = 0x3a3f4b;
const UMBRELLA_HEIGHT = 2.2;
const UMBRELLA_RADIUS = 1.3;
const CAFE_CHAIRS = 3;
/** Umbrellas when the track names no awning colors. */
const DEFAULT_UMBRELLA_COLORS = ['#ff5a4e', '#3a7bff', '#2f8f5b'];

/** Red-or-color and white stripes around an umbrella or along an awning. */
export function stripeMaterial(color: string): THREE.MeshLambertMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 8;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : color;
    ctx.fillRect(i * 8, 0, 8, 8);
  }
  return new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(canvas) });
}

interface Kit {
  palmTrunk: THREE.BufferGeometry;
  frond: THREE.BufferGeometry;
  coconuts: THREE.BufferGeometry;
  pole: THREE.BufferGeometry;
  globe: THREE.BufferGeometry;
  planter: THREE.BufferGeometry;
  thinTrunk: THREE.BufferGeometry;
  canopy: THREE.BufferGeometry;
  tableTop: THREE.BufferGeometry;
  umbrella: THREE.BufferGeometry;
  chairSeat: THREE.BufferGeometry;
  chairBack: THREE.BufferGeometry;
  materials: {
    palmTrunk: THREE.Material;
    frond: THREE.Material;
    coconut: THREE.Material;
    pole: THREE.Material;
    globe: THREE.Material;
    planter: THREE.Material;
    treeTrunk: THREE.Material;
    leaves: THREE.Material[];
    table: THREE.Material;
    chair: THREE.Material;
    umbrellas: THREE.Material[];
  };
}

export interface TownPropDrawer {
  /** Queues one town prop standing at `groundY`. */
  add(prop: Prop & { kind: TownPropKind }, groundY: number): void;
}

const place = {
  holder: new THREE.Matrix4(),
  local: new THREE.Matrix4(),
  world: new THREE.Matrix4(),
  position: new THREE.Vector3(),
  rotation: new THREE.Quaternion(),
  euler: new THREE.Euler(),
  scale: new THREE.Vector3(),
};

/** A stable pick from a list by a prop's turn, so a prop always gets the same one. */
function pick<T>(list: readonly T[], prop: Prop, salt: number): T {
  return list[
    Math.floor(Math.abs(Math.sin(prop.turn * 12.9898 + salt) * 43758.5453)) % list.length
  ];
}

export function createTownPropDrawer(
  batches: Batches,
  umbrellaColors: readonly string[] = DEFAULT_UMBRELLA_COLORS,
): TownPropDrawer {
  const kit: Kit = {
    palmTrunk: new THREE.CylinderGeometry(0.1, 0.17, PALM_HEIGHT, 6),
    frond: new THREE.BoxGeometry(0.32, 0.05, 1.8),
    coconuts: new THREE.IcosahedronGeometry(0.2, 0),
    pole: new THREE.BoxGeometry(0.1, LAMP_HEIGHT, 0.1),
    globe: new THREE.SphereGeometry(0.22, 10, 8),
    planter: new THREE.BoxGeometry(PLANTER_SIZE, PLANTER_HEIGHT, PLANTER_SIZE),
    thinTrunk: new THREE.CylinderGeometry(0.07, 0.1, STREET_TREE_HEIGHT, 5),
    canopy: new THREE.IcosahedronGeometry(0.95, 0),
    tableTop: new THREE.CylinderGeometry(0.45, 0.45, 0.06, 10),
    umbrella: new THREE.ConeGeometry(UMBRELLA_RADIUS, 0.5, 8, 1, true),
    chairSeat: new THREE.BoxGeometry(0.4, 0.06, 0.4),
    chairBack: new THREE.BoxGeometry(0.4, 0.45, 0.06),
    materials: {
      palmTrunk: flatMaterial(PALM_TRUNK_COLOR),
      frond: flatMaterial(PALM_FROND_COLOR),
      coconut: flatMaterial(COCONUT_COLOR),
      pole: flatMaterial(LAMP_POLE_COLOR),
      globe: new THREE.MeshLambertMaterial({ color: LAMP_GLOBE_COLOR, emissive: LAMP_GLOW }),
      planter: flatMaterial(PLANTER_COLOR),
      treeTrunk: flatMaterial(STREET_TREE_TRUNK),
      leaves: STREET_TREE_LEAVES.map((c) => flatMaterial(c)),
      table: flatMaterial(TABLE_COLOR),
      chair: flatMaterial(CHAIR_COLOR),
      umbrellas: umbrellaColors.map((c) => {
        const material = stripeMaterial(c);
        material.side = THREE.DoubleSide;
        return material;
      }),
    },
  };
  const m = kit.materials;
  const { holder, local, world, position, rotation, euler, scale } = place;

  /** Queues `geometry` at a local placement inside the prop's holder. */
  const put = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    order: THREE.EulerOrder = 'XYZ',
  ) => {
    local.compose(
      position.set(x, y, z),
      rotation.setFromEuler(euler.set(rx, ry, rz, order)),
      scale.set(1, 1, 1),
    );
    batches.add(geometry, material, world.multiplyMatrices(holder, local));
  };

  return {
    add(prop, groundY) {
      holder.makeRotationY(prop.turn).setPosition(prop.at.x, groundY, prop.at.z);
      switch (prop.kind) {
        case 'palm': {
          // A slight lean, fronds from a crown just off the trunk's axis.
          put(kit.palmTrunk, m.palmTrunk, 0.1, PALM_HEIGHT / 2, 0, 0, 0, -0.08);
          put(kit.coconuts, m.coconut, 0.2, PALM_HEIGHT - 0.1, 0);
          for (let k = 0; k < PALM_FRONDS; k++) {
            const around = (k / PALM_FRONDS) * Math.PI * 2;
            // Each frond hangs out from the crown, turned around it, tipped down.
            put(
              kit.frond,
              m.frond,
              0.22 + Math.sin(around) * FROND_REACH,
              PALM_HEIGHT - 0.3,
              Math.cos(around) * FROND_REACH,
              FROND_DROOP,
              around,
              0,
              'YXZ',
            );
          }
          return;
        }
        case 'lamp':
          put(kit.pole, m.pole, 0, LAMP_HEIGHT / 2, 0);
          put(kit.planter, m.pole, 0, 0.05, 0);
          put(kit.globe, m.globe, 0, LAMP_HEIGHT + 0.1, 0);
          return;
        case 'streetTree':
          put(kit.planter, m.planter, 0, PLANTER_HEIGHT / 2, 0);
          put(kit.thinTrunk, m.treeTrunk, 0, STREET_TREE_HEIGHT / 2, 0);
          put(kit.canopy, pick(m.leaves, prop, 1), 0, STREET_TREE_HEIGHT + 0.3, 0);
          return;
        case 'cafe': {
          put(kit.tableTop, m.table, 0, 0.75, 0);
          put(kit.pole, m.table, 0, LAMP_HEIGHT / 2 - 0.2, 0);
          put(kit.umbrella, pick(m.umbrellas, prop, 2), 0, UMBRELLA_HEIGHT, 0);
          for (let k = 0; k < CAFE_CHAIRS; k++) {
            const around = (k / CAFE_CHAIRS) * Math.PI * 2;
            const x = Math.sin(around) * 0.8;
            const z = Math.cos(around) * 0.8;
            put(kit.chairSeat, m.chair, x, 0.45, z, 0, around);
            put(
              kit.chairBack,
              m.chair,
              x + Math.sin(around) * 0.2,
              0.7,
              z + Math.cos(around) * 0.2,
              0,
              around,
            );
          }
          return;
        }
      }
    },
  };
}
