// What fills Theme Park between its big rides: a swing ride, teacups and a
// helter-skelter wherever there is room for them, poles with strings of
// flags and lights round the plaza, a fountain, flower beds, hedges cut into
// shapes, game booths and visitors strolling about.

import * as THREE from 'three';
import { chunked } from '../chunks';
import { createRng, type Rng } from '../../sim/rng';
import type { Site } from '../../sim/site';
import type { FairgroundScenery } from '../../sim/themes/fairgroundData';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import type { Vec2 } from '../../sim/vec';
import { createColorBatch, type ColorBatch } from '../scenery/colorBatch';
import type { FanSpot } from '../scenery/fans';
import { leafTint, plant, type PlantKind } from '../scenery/foliage';
import { addCopies, standing, type Copy } from '../scenery/instances';
import { bladeMaterial, shapeMaterial, shapeOf } from '../scenery/shapes';
import { createWater } from '../scenery/water';

type Animate = (time: number) => void;

const SEED = 701;
const TRIES = 2500;
/** New rides keep this far past their own radius from the road's middle, units. */
const ROAD_GAP = 4.4;
const RED = 0xcf3f34;
const BLUE = 0x2f66d0;
const YELLOW = 0xe0b02c;
const GREEN = 0x3c8f4c;
const CREAM = 0xd9d2bf;
const GOLD = 0xc29a3c;
const PINK = 0xe07ea6;
const TEAL = 0x2f9a98;
const FLAGS = [RED, YELLOW, BLUE, GREEN, PINK, CREAM];

/** A free spot inside the fence for something this wide, claimed; null if the park is full. */
function findRoom(site: Site, random: Rng, reach: number, radius: number): Vec2 | null {
  for (let tries = 0; tries < TRIES; tries++) {
    const at = {
      x: (random() - 0.5) * 2 * (reach - radius),
      z: (random() - 0.5) * 2 * (reach - radius),
    };
    if (site.roadDistance(at.x, at.z) < radius + ROAD_GAP || !site.isFree(at.x, at.z, radius))
      continue;
    site.claim(at.x, at.z, radius + 0.4);
    return at;
  }
  return null;
}

const at = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);

/** A striped cone roof with a scalloped rim, in slices. */
function tentRoof(
  batch: ColorBatch,
  radius: number,
  height: number,
  y: number,
  a: number,
  b: number,
  slices = 16,
): void {
  const step = (Math.PI * 2) / slices;
  for (let k = 0; k < slices; k++) {
    const color = k % 2 ? a : b;
    batch.add(
      new THREE.ConeGeometry(radius, height, 1, 1, true, k * step, step),
      color,
      at(0, y + height / 2, 0),
    );
    batch.add(
      new THREE.CylinderGeometry(radius, radius, height * 0.16, 1, 1, true, k * step, step),
      k % 2 ? b : a,
      at(0, y - height * 0.07, 0),
    );
  }
  batch.add(
    new THREE.SphereGeometry(radius * 0.09, 10, 8),
    GOLD,
    at(0, y + height + radius * 0.05, 0),
  );
}

function groupOf(batch: ColorBatch): THREE.Group {
  const group = new THREE.Group();
  const mesh = batch.build();
  if (mesh) {
    // Cones drawn a slice at a time show their insides from below.
    (mesh.material as THREE.Material).side = THREE.DoubleSide;
    group.add(mesh);
  }
  return group;
}

/** Chairs on chains that swing out as the top turns. */
function addSwingRide(scene: THREE.Scene, spot: Vec2): Animate {
  const still = createColorBatch();
  still.add(new THREE.CylinderGeometry(5.2, 5.5, 0.4, 32), 0xa89a7c, at(0, 0.2, 0));
  still.add(new THREE.CylinderGeometry(1.1, 1.5, 1.6, 12), RED, at(0, 1.2, 0));
  still.add(new THREE.CylinderGeometry(0.62, 0.8, 8, 12), CREAM, at(0, 5, 0));
  for (let k = 0; k < 5; k++)
    still.add(
      new THREE.CylinderGeometry(0.72, 0.74, 0.28, 12),
      k % 2 ? YELLOW : BLUE,
      at(0, 2.8 + k * 1.4, 0),
    );
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    if (k === 0) continue;
    still.box(0.09, 1, 0.09, CREAM, Math.sin(a) * 5.1, 0.9, Math.cos(a) * 5.1);
    still.box(2.3, 0.07, 0.07, CREAM, Math.sin(a) * 5.05, 1.35, Math.cos(a) * 5.05, a);
  }
  const base = groupOf(still);
  base.position.set(spot.x, 0, spot.z);
  scene.add(base);
  const crown = createColorBatch();
  tentRoof(crown, 3.6, 1.7, 8.9, RED, CREAM);
  crown.add(new THREE.CylinderGeometry(3.3, 2.1, 0.8, 20), YELLOW, at(0, 8.4, 0));
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    crown.add(
      new THREE.SphereGeometry(0.13, 6, 5),
      0xfff0b0,
      at(Math.sin(a) * 3.66, 8.75, Math.cos(a) * 3.66),
    );
  }
  const top = groupOf(crown);
  base.add(top);
  const chairs: THREE.Group[] = [];
  const material = shapeMaterial();
  for (let k = 0; k < 12; k++) {
    const color = FLAGS[k % 5];
    const chair = new THREE.Mesh(
      shapeOf([
        ...[-0.2, 0.2].map((x) => ({
          geometry: new THREE.CylinderGeometry(0.014, 0.014, 4.3, 3),
          color: 0x8d949e,
          at: [x, -2.15, 0] as const,
        })),
        { geometry: new THREE.BoxGeometry(0.5, 0.08, 0.45), color, at: [0, -4.35, 0] },
        { geometry: new THREE.BoxGeometry(0.5, 0.5, 0.07), color, at: [0, -4.1, -0.22] },
        {
          geometry: new THREE.CylinderGeometry(0.15, 0.17, 0.45, 6),
          color: FLAGS[(k + 2) % 5],
          at: [0, -4.05, 0],
        },
        { geometry: new THREE.SphereGeometry(0.15, 7, 5), color: 0xc99368, at: [0, -3.68, 0] },
        ...[-0.09, 0.09].map((x) => ({
          geometry: new THREE.BoxGeometry(0.1, 0.4, 0.1),
          color: 0x3a4a6b,
          at: [x, -4.5, 0.26] as const,
        })),
      ]),
      material,
    );
    chair.castShadow = true;
    const hang = new THREE.Group();
    const a = (k / 12) * Math.PI * 2;
    hang.position.set(Math.sin(a) * 3.2, 8.5, Math.cos(a) * 3.2);
    hang.rotation.y = a;
    const swing = new THREE.Group();
    chair.rotation.y = Math.PI / 2;
    swing.add(chair);
    hang.add(swing);
    top.add(hang);
    chairs.push(swing);
  }
  return (time) => {
    // It winds up, runs and slows again.
    const pace = 0.5 + 0.5 * Math.sin(time * 0.12 - 1);
    top.rotation.y = time * 0.75 - Math.cos(time * 0.12 - 1) * 2.4;
    for (const chair of chairs) chair.rotation.x = -0.2 - pace * 0.72;
  };
}

/** Teacups spinning on a turning saucer. */
function addTeacups(scene: THREE.Scene, spot: Vec2): Animate {
  const floor = createColorBatch();
  floor.add(new THREE.CylinderGeometry(4.6, 4.9, 0.45, 36), CREAM, at(0, 0.22, 0));
  floor.add(new THREE.CylinderGeometry(4.3, 4.3, 0.06, 36), 0x7f6aa8, at(0, 0.47, 0));
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    floor.add(
      new THREE.SphereGeometry(0.16, 7, 5),
      0xfff0b0,
      at(Math.sin(a) * 4.68, 0.5, Math.cos(a) * 4.68),
    );
  }
  // The teapot in the middle.
  floor.add(new THREE.SphereGeometry(1.05, 16, 11), TEAL, at(0, 1.45, 0));
  floor.add(new THREE.CylinderGeometry(0.5, 0.62, 0.2, 14), CREAM, at(0, 2.42, 0));
  floor.add(new THREE.SphereGeometry(0.2, 9, 7), GOLD, at(0, 2.65, 0));
  floor.add(
    new THREE.CylinderGeometry(0.14, 0.28, 1.2, 8),
    TEAL,
    at(1.3, 1.8, 0).multiply(new THREE.Matrix4().makeRotationZ(-0.9)),
  );
  floor.add(new THREE.TorusGeometry(0.52, 0.12, 7, 14), TEAL, at(-1.1, 1.5, 0));
  const saucer = groupOf(floor);
  saucer.position.set(spot.x, 0, spot.z);
  scene.add(saucer);
  const cups = [PINK, YELLOW, BLUE, GREEN, RED, 0x8a5fc0].map((color, k) => {
    const b = createColorBatch();
    b.add(new THREE.CylinderGeometry(1.0, 1.05, 0.12, 20), CREAM, at(0, 0.56, 0));
    b.add(new THREE.CylinderGeometry(0.98, 0.6, 1.0, 18, 1, true), color, at(0, 1.1, 0));
    b.add(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 14), color, at(0, 0.66, 0));
    b.add(
      new THREE.TorusGeometry(0.98, 0.06, 5, 20),
      CREAM,
      at(0, 1.6, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)),
    );
    b.add(new THREE.TorusGeometry(0.34, 0.08, 6, 12), color, at(1.02, 1.12, 0));
    for (let p = 0; p < 3; p++) {
      const a = p * 2.1 + k;
      b.add(
        new THREE.CylinderGeometry(0.17, 0.2, 0.5, 7),
        FLAGS[(p + k) % 6],
        at(Math.sin(a) * 0.5, 1.35, Math.cos(a) * 0.5),
      );
      b.add(
        new THREE.SphereGeometry(0.18, 8, 6),
        [0xc99368, 0x8d5c3a, 0xe0b48a][p],
        at(Math.sin(a) * 0.5, 1.78, Math.cos(a) * 0.5),
      );
    }
    const cup = groupOf(b);
    const a = (k / 6) * Math.PI * 2;
    cup.position.set(Math.sin(a) * 2.95, 0, Math.cos(a) * 2.95);
    saucer.add(cup);
    return cup;
  });
  return (time) => {
    saucer.rotation.y = time * 0.35;
    cups.forEach((cup, k) => (cup.rotation.y = -time * (1.1 + (k % 3) * 0.3) * (k % 2 ? 1 : -1)));
  };
}

/** A lighthouse-shaped tower with a slide winding down it. */
function addHelterSkelter(scene: THREE.Scene, spot: Vec2): void {
  const b = createColorBatch();
  b.add(new THREE.CylinderGeometry(3.1, 3.3, 0.35, 28), 0xa89a7c, at(0, 0.17, 0));
  for (let k = 0; k < 7; k++) {
    b.add(
      new THREE.CylinderGeometry(1.5 - k * 0.09, 1.58 - k * 0.09, 1.15, 18),
      k % 2 ? CREAM : BLUE,
      at(0, 0.9 + k * 1.15, 0),
    );
  }
  b.add(new THREE.CylinderGeometry(1.45, 1.45, 0.16, 18), GOLD, at(0, 8.5, 0));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    b.box(0.1, 1.2, 0.1, CREAM, Math.sin(a) * 1.25, 9.1, Math.cos(a) * 1.25);
  }
  const roof = createColorBatch();
  tentRoof(roof, 1.75, 1.9, 9.75, YELLOW, RED, 12);
  const turns = 2.35;
  const steps = 58;
  for (let k = 0; k < steps; k++) {
    const t = k / steps;
    const a = t * turns * Math.PI * 2;
    const y = 7.9 - t * 7.3;
    const r = 2.05 + t * 0.35;
    const tilt = new THREE.Matrix4()
      .makeRotationY(a)
      .setPosition(Math.sin(a) * r, y, Math.cos(a) * r);
    const slope = new THREE.Matrix4().makeRotationZ(-0.23);
    b.add(new THREE.BoxGeometry(0.62, 0.08, 0.85), RED, tilt.clone().multiply(slope));
    b.add(
      new THREE.BoxGeometry(0.62, 0.32, 0.07),
      YELLOW,
      tilt
        .clone()
        .multiply(slope)
        .multiply(at(0, 0.18, 0.42)),
    );
  }
  b.box(1.1, 1.8, 0.12, 0x4a2f1c, 0, 1.2, 1.56);
  const group = groupOf(b);
  group.add(groupOf(roof));
  group.position.set(spot.x, 0, spot.z);
  scene.add(group);
}

/** A stall for throwing balls, with prizes hung along the back. */
function gameBooth(batch: ColorBatch, spot: Vec2, turn: number, color: number): void {
  const frame = new THREE.Matrix4().makeRotationY(turn).setPosition(spot.x, 0, spot.z);
  const box = (
    w: number,
    h: number,
    d: number,
    tint: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
  ) =>
    batch.add(
      new THREE.BoxGeometry(w, h, d),
      tint,
      frame.clone().multiply(new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z)),
    );
  box(3.6, 0.14, 2.4, 0x8a7a5e, 0, 0.07, 0);
  box(3.5, 2.5, 0.1, new THREE.Color(color).multiplyScalar(0.62).getHex(), 0, 1.3, 1.1);
  for (const x of [-1.72, 1.72]) {
    box(0.1, 2.5, 2.2, CREAM, x, 1.3, 0);
  }
  for (let k = 0; k < 8; k++) {
    const tint = k % 2 ? CREAM : color;
    box(0.45, 0.85, 0.1, tint, -1.575 + k * 0.45, 0.45, -1.15);
    box(0.45, 0.09, 1.5, tint, -1.575 + k * 0.45, 2.75, -1.0, -0.3);
    box(0.45, 0.09, 1.6, tint, -1.575 + k * 0.45, 2.97, 0.5, 0.06);
    box(0.45, 0.24, 0.05, k % 2 ? color : CREAM, -1.575 + k * 0.45, 2.42, -1.72);
  }
  box(3.6, 0.1, 0.55, 0xa9783f, 0, 0.93, -1.0);
  for (let k = 0; k < 7; k++) {
    const x = -1.35 + k * 0.45;
    const tint = FLAGS[(k * 2) % 6];
    batch.add(
      new THREE.SphereGeometry(0.17, 8, 6),
      tint,
      frame.clone().multiply(at(x, 1.95, 0.95)),
    );
    batch.add(
      new THREE.SphereGeometry(0.12, 7, 5),
      tint,
      frame.clone().multiply(at(x, 2.17, 0.95)),
    );
  }
  for (const [x, y] of [
    [-0.3, 1.12],
    [0, 1.12],
    [0.3, 1.12],
    [-0.15, 1.36],
    [0.15, 1.36],
    [0, 1.6],
  ]) {
    batch.add(
      new THREE.CylinderGeometry(0.1, 0.1, 0.23, 8),
      0xb9bfc8,
      frame.clone().multiply(at(x, y - 0.12, 0.5)),
    );
  }
  box(1.4, 0.14, 0.4, 0xa9783f, 0, 0.8, 0.5);
}

/** Strings of flags and bulbs hung from pole to pole, all in one mesh. */
function addStrings(
  scene: THREE.Scene,
  spans: readonly (readonly [Vec2, Vec2])[],
  height: number,
): void {
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  const bulbs: Copy[] = [];
  for (const [a, b] of spans) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const count = Math.max(3, Math.round(length / 0.75));
    const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
    const sag = length * 0.09;
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const y = height - Math.sin(t * Math.PI) * sag;
      positions.push(
        x - ux * 0.25,
        y,
        z - uz * 0.25,
        x + ux * 0.25,
        y,
        z + uz * 0.25,
        x + uz * 0.06,
        y - 0.55,
        z - ux * 0.06,
      );
      color.set(FLAGS[k % FLAGS.length]);
      for (let n = 0; n < 3; n++) colors.push(color.r, color.g, color.b);
      if (k % 2 === 0) bulbs.push({ matrix: standing(x + ux * 0.37, y - 0.05, z + uz * 0.37) });
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const flags = new THREE.Mesh(geometry, bladeMaterial());
  scene.add(flags);
  addCopies(
    scene,
    new THREE.OctahedronGeometry(0.1, 0),
    new THREE.MeshBasicMaterial({ color: 0xfff0b0 }),
    bulbs,
  );
}

/** A three-tiered fountain with falling water. */
function addFountain(scene: THREE.Scene, spot: Vec2): Animate {
  const b = createColorBatch();
  const stone = 0xb3a88f;
  b.add(new THREE.CylinderGeometry(2.5, 2.6, 0.7, 28), stone, at(0, 0.35, 0));
  b.add(
    new THREE.TorusGeometry(2.45, 0.17, 6, 32),
    0xc9bfa6,
    at(0, 0.72, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)),
  );
  b.add(new THREE.CylinderGeometry(0.28, 0.42, 1.5, 10), stone, at(0, 1.4, 0));
  b.add(new THREE.CylinderGeometry(1.25, 0.35, 0.42, 20), 0xc9bfa6, at(0, 2.1, 0));
  b.add(new THREE.CylinderGeometry(0.16, 0.24, 0.9, 8), stone, at(0, 2.6, 0));
  b.add(new THREE.CylinderGeometry(0.62, 0.18, 0.3, 16), 0xc9bfa6, at(0, 3.05, 0));
  b.add(new THREE.SphereGeometry(0.18, 8, 6), GOLD, at(0, 3.35, 0));
  const group = groupOf(b);
  group.position.set(spot.x, 0, spot.z);
  scene.add(group);
  const water = createWater({ color: 0x4fb4c8, deep: 0x3a9cba, tile: 2, glint: 0.5 });
  for (const [radius, y] of [
    [2.35, 0.74],
    [1.15, 2.33],
    [0.56, 3.21],
  ]) {
    const surface = new THREE.Mesh(new THREE.CircleGeometry(radius, 26), water.material);
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(spot.x, y, spot.z);
    scene.add(surface);
  }
  const drop = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.075, 0),
    new THREE.MeshBasicMaterial({ color: 0xd6f1f7, transparent: true, opacity: 0.8 }),
    110,
  );
  drop.frustumCulled = false;
  scene.add(drop);
  const matrix = new THREE.Matrix4();
  return (time) => {
    water.update(time);
    for (let k = 0; k < drop.count; k++) {
      const a = k * 2.399;
      const t = (time * 0.75 + k * 0.137) % 1;
      const upper = k % 3 === 0;
      const reach = upper ? 0.1 + t * 0.62 : 1.15 + t * 0.75;
      const y = upper ? 3.3 + 1.5 * t - 2.4 * t * t : 2.25 + 0.25 * t - 1.75 * t * t;
      matrix
        .makeScale(1, 1.5, 1)
        .setPosition(spot.x + Math.cos(a) * reach, y, spot.z + Math.sin(a) * reach);
      drop.setMatrixAt(k, matrix);
    }
    drop.instanceMatrix.needsUpdate = true;
  };
}

/** Everything extra. `spots` receives the visitors; returns the steps that animate the rides. */
export function addParkExtras(
  scene: THREE.Scene,
  data: TrackData,
  park: FairgroundScenery,
  site: Site,
  spots: FanSpot[],
): Animate[] {
  const random = createRng(SEED);
  const reach = (data.map.size / 2 - 16) * data.map.scale;
  const animations: Animate[] = [];
  const batch = createColorBatch();
  const material = shapeMaterial();
  const plants = new Map<PlantKind, Copy[]>();
  const grow = (kind: PlantKind, x: number, z: number, size: number) => {
    const list = plants.get(kind) ?? [];
    list.push({ matrix: standing(x, 0, z, random() * 6.3, size), tint: leafTint(random, 0.14) });
    plants.set(kind, list);
  };
  /** A round flower bed with a stone edge. */
  const flowerBed = (spot: Vec2, radius: number) => {
    batch.add(
      new THREE.CylinderGeometry(radius, radius + 0.06, 0.24, 18),
      0xa79c84,
      at(spot.x, 0.1, spot.z),
    );
    batch.add(
      new THREE.CylinderGeometry(radius - 0.14, radius - 0.14, 0.06, 18),
      0x4a3522,
      at(spot.x, 0.22, spot.z),
    );
    const kinds: PlantKind[] = ['poppies', 'buttercups', 'daisies', 'bluebells'];
    const first = Math.floor(random() * 4);
    for (let k = 0; k < radius * radius * 16; k++) {
      const r = Math.sqrt((k + 0.5) / (radius * radius * 16)) * (radius - 0.25);
      const a = k * 2.399;
      grow(
        kinds[(first + Math.floor((r / radius) * 2.99)) % 4],
        spot.x + Math.cos(a) * r,
        spot.z + Math.sin(a) * r,
        1.15,
      );
    }
  };

  for (const [radius, build] of [
    [5.6, addSwingRide],
    [5, addTeacups],
    [3.5, addHelterSkelter],
  ] as const) {
    const room = findRoom(site, random, reach, radius);
    if (!room) continue;
    const step = build(scene, room);
    if (step) animations.push(step);
  }
  const pool = findRoom(site, random, reach, 3);
  if (pool) animations.push(addFountain(scene, pool));
  const middle = { x: 0, z: 0 };
  for (const color of [RED, BLUE, GREEN, 0x8a5fc0, 0xdf7a2c]) {
    const room = findRoom(site, random, reach, 2.3);
    if (room) gameBooth(batch, room, Math.atan2(room.x - middle.x, room.z - middle.z), color);
  }

  // Round the plaza: poles with flags and lights strung between them, flower beds and clipped trees.
  if (park.plaza) {
    const center = mapToWorld(data, park.plaza.center);
    const rim = park.plaza.radius * data.map.scale - 0.8;
    const poles = Array.from({ length: 14 }, (_, k) => {
      const a = (k / 14) * Math.PI * 2;
      return { x: center.x + Math.cos(a) * rim, z: center.z + Math.sin(a) * rim };
    });
    poles.forEach((pole, k) => {
      batch.add(new THREE.CylinderGeometry(0.08, 0.12, 5, 8), CREAM, at(pole.x, 2.5, pole.z));
      for (let s = 0; s < 4; s++)
        batch.add(
          new THREE.CylinderGeometry(0.125, 0.125, 0.4, 8),
          k % 2 ? RED : BLUE,
          at(pole.x, 0.6 + s * 1.2, pole.z),
        );
      batch.add(new THREE.SphereGeometry(0.2, 8, 6), GOLD, at(pole.x, 5.1, pole.z));
      const a = ((k + 0.5) / 14) * Math.PI * 2;
      const bed = {
        x: center.x + Math.cos(a) * (rim - 0.9),
        z: center.z + Math.sin(a) * (rim - 0.9),
      };
      if (k % 2) flowerBed(bed, 1.05);
      else {
        batch.add(new THREE.BoxGeometry(0.9, 0.5, 0.9), 0x9a5236, at(bed.x, 0.25, bed.z));
        for (let s = 0; s < 3; s++) {
          batch.add(
            new THREE.IcosahedronGeometry(0.55 - s * 0.13, 1),
            [0x3c7a3e, 0x4a8a45, 0x5c9a4e][s],
            at(bed.x, 0.95 + s * 0.78, bed.z),
          );
        }
      }
    });
    addStrings(
      scene,
      poles.map((pole, k) => [pole, poles[(k + 1) % poles.length]] as const),
      4.95,
    );
    // People strolling round it.
    for (let k = 0; k < 70; k++) {
      const a = random() * Math.PI * 2;
      const inner = (park.carousel?.radius ?? 6) + 2.6;
      const r = inner + random() * (rim - 2 - inner);
      spots.push({
        x: center.x + Math.cos(a) * r,
        y: 0.02,
        z: center.z + Math.sin(a) * r,
        facing: random() * Math.PI * 2,
      });
    }
  }
  for (let k = 0; k < 14; k++) {
    const room = findRoom(site, random, reach, 1.5);
    if (room) flowerBed(room, 1.25);
  }
  for (let k = 0; k < 16; k++) {
    const room = findRoom(site, random, reach, 0.9);
    if (!room) continue;
    // A clipped hedge: a cone, a ball on a ball, or a spiral of rings.
    const kind = k % 3;
    batch.add(new THREE.CylinderGeometry(0.5, 0.42, 0.5, 8), 0x9a5236, at(room.x, 0.25, room.z));
    if (kind === 0)
      batch.add(new THREE.ConeGeometry(0.75, 2.6, 10), 0x3c7a3e, at(room.x, 1.8, room.z));
    else if (kind === 1) {
      batch.add(new THREE.IcosahedronGeometry(0.75, 1), 0x3c7a3e, at(room.x, 1.15, room.z));
      batch.add(new THREE.IcosahedronGeometry(0.48, 1), 0x4a8a45, at(room.x, 2.15, room.z));
    } else {
      for (let s = 0; s < 5; s++)
        batch.add(
          new THREE.CylinderGeometry(0.62 - s * 0.11, 0.7 - s * 0.11, 0.42, 10),
          s % 2 ? 0x4a8a45 : 0x35703a,
          at(room.x, 0.75 + s * 0.46, room.z),
        );
    }
  }
  // Visitors between the stalls and rides, some in twos and threes.
  for (let tries = 0, groups = 0; tries < 3000 && groups < 55; tries++) {
    const x = (random() - 0.5) * 2 * reach;
    const z = (random() - 0.5) * 2 * reach;
    if (site.roadDistance(x, z) < 6.5 || !site.isFree(x, z, 0.8)) continue;
    groups++;
    site.claim(x, z, 0.8);
    const size = 1 + Math.floor(random() * 3);
    const facing = random() * Math.PI * 2;
    for (let k = 0; k < size; k++) {
      const a = facing + (k / size) * Math.PI * 2;
      spots.push({
        x: x + Math.cos(a) * 0.45,
        y: 0,
        z: z + Math.sin(a) * 0.45,
        facing: size > 1 ? Math.atan2(Math.cos(a), Math.sin(a)) : facing,
      });
    }
  }
  const mesh = batch.build();
  if (mesh) scene.add(chunked(mesh, 36));
  for (const [kind, copies] of plants)
    addCopies(scene, plant(kind), material, copies, { cell: 40, reach: 130 });
  return animations;
}
