// Theme Park's midway: the paved plaza round the carousel and the footpaths,
// the bumper cars bouncing about under a striped canopy, the popcorn and
// ice cream stands, the entrance gate with its sign, a bunch of balloons,
// lamp posts and benches.

import * as THREE from 'three';
import type { MapPoint } from '../../sim/path';
import type { FairgroundScenery } from '../../sim/themes/fairgroundData';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import { createColorBatch } from '../scenery/colorBatch';
import { groundMaterial, pavingTexture } from '../textures/ground';
import {
  fuse,
  matte,
  part,
  put,
  shadowed,
  shiny,
  signTexture,
  softBox,
  stripeTexture,
} from '../softShapes';

const PAVING_LIFT = 0.01;
/** The plaza's inner ring is this share of its radius. */
const PLAZA_INNER_SHARE = 118 / 136;
const PATH_WIDTH = 3.0;
/** Paving is painted this much darker than it should look: the ground is lit bright (see textures/ground.ts). */
const PAVING_SHADE = 0.68;
const BRICK_COLOR = 0x8a4f3a;
/** Draws paving in front of the grass even from far away. */
const ABOVE_GRASS = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 };
const BUMPER_COLORS = [0xff5a4e, 0x3a7bff, 0x4f9a5a, 0xffd23f, 0x9b6bff];
/** Bumper cars keep this far from the rink's rails, units. */
const RINK_MARGIN_X = 1.6;
const RINK_MARGIN_Z = 1.8;
const BUMPER_BASE_SPEED = 2;
const BUMPER_SPEED_STEP = 0.3;
const CANOPY_HEIGHT = 7.2;
const BALLOON_COLORS = [0xff5a4e, 0xffd23f, 0x3a7bff, 0x4f9a5a, 0x9b6bff];
const BALLOON_HEIGHT = 7;
const BALLOON_BOB = 0.25;
const LAMP_HEIGHT = 4.6;
const DEGREES = Math.PI / 180;

type Animate = (time: number) => void;

export function addMidway(scene: THREE.Scene, data: TrackData, park: FairgroundScenery): Animate {
  const world = (p: MapPoint) => mapToWorld(data, p);
  const animations: Animate[] = [];
  const [paveA, paveB] = park.paving.map((c) =>
    new THREE.Color(c).multiplyScalar(PAVING_SHADE).getHex(),
  );
  const slabs = (color: number, tiles: number, tile: number) =>
    groundMaterial(
      {
        map: pavingTexture(color, tiles),
        tile,
        dark: [0.88, 0.88, 0.92],
        light: [1.1, 1.06, 1],
        patch: 20,
        blend: 0.12,
      },
      ABOVE_GRASS,
    );
  const paving = slabs(paveA, 8, 4.6);
  const pavingInner = slabs(paveB, 6, 5.2);
  const kerbs = createColorBatch();

  if (park.plaza) {
    const at = world(park.plaza.center);
    const radius = park.plaza.radius * data.map.scale;
    const bands: [number, number, THREE.Material][] = [
      [0, radius * PLAZA_INNER_SHARE, pavingInner],
      [radius * PLAZA_INNER_SHARE, radius, paving],
      // Two rings of darker brick pick out the edge of the inner circle.
      [radius * (PLAZA_INNER_SHARE - 0.03), radius * PLAZA_INNER_SHARE, slabs(BRICK_COLOR, 12, 3)],
      [radius * 0.97, radius, slabs(BRICK_COLOR, 12, 3)],
    ];
    bands.forEach(([from, to, material], k) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(from, to, 96, 1), material);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(at.x, PAVING_LIFT * (1 + k * 0.5), at.z);
      ring.receiveShadow = true;
      scene.add(ring);
    });
    kerbs.add(
      new THREE.TorusGeometry(radius, 0.09, 4, 96),
      0x9a9080,
      new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(at.x, 0.03, at.z),
    );
  }
  for (const [from, to] of park.paths) {
    const a = world(from);
    const b = world(to);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(PATH_WIDTH, length + PATH_WIDTH), paving);
    const turn = Math.atan2(b.x - a.x, b.z - a.z);
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = -turn;
    strip.position.set((a.x + b.x) / 2, PAVING_LIFT * 1.2, (a.z + b.z) / 2);
    strip.receiveShadow = true;
    scene.add(strip);
    for (const side of [-1, 1]) {
      const off = (side * PATH_WIDTH) / 2;
      kerbs.box(
        0.16,
        0.1,
        length + PATH_WIDTH,
        0x9a9080,
        (a.x + b.x) / 2 + Math.cos(turn) * off,
        0.03,
        (a.z + b.z) / 2 - Math.sin(turn) * off,
        turn,
      );
    }
  }
  const edging = kerbs.build();
  if (edging) scene.add(edging);
  if (park.bumperCars) animations.push(addBumperCars(scene, data, park.bumperCars));
  for (const stand of park.foodStands)
    addFoodStand(scene, world(stand.at), stand.label, stand.color);
  if (park.entrance) addEntrance(scene, world(park.entrance.at), park.entrance.sign);
  if (park.balloons) animations.push(addBalloons(scene, world(park.balloons.at)));

  const batch = createColorBatch();
  const glow = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const globes = new THREE.Group();
  for (const lamp of park.lamps) {
    const at = world(lamp);
    batch.box(0.22, LAMP_HEIGHT, 0.22, 0x2b2f3a, at.x, LAMP_HEIGHT / 2, at.z);
    batch.box(0.5, 0.3, 0.5, 0x2b2f3a, at.x, 0.15, at.z);
    batch.box(1.1, 0.12, 0.12, 0x2b2f3a, at.x, LAMP_HEIGHT - 0.2, at.z);
    for (const side of [-0.55, 0.55]) {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), glow);
      globe.position.set(at.x + side, LAMP_HEIGHT + 0.05, at.z);
      globes.add(globe);
    }
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), glow);
    top.position.set(at.x, LAMP_HEIGHT + 0.2, at.z);
    globes.add(top);
  }
  for (const bench of park.benches) {
    const at = world(bench.at);
    const turn = bench.turn * DEGREES;
    const local = (x: number, z: number) => ({
      x: at.x + Math.cos(turn) * x + Math.sin(turn) * z,
      z: at.z - Math.sin(turn) * x + Math.cos(turn) * z,
    });
    const seat = local(0, 0);
    batch.box(3, 0.25, 1.0, 0xa8743f, seat.x, 1.0, seat.z, turn);
    const back = local(0, -0.45);
    batch.box(3, 0.8, 0.2, 0xa8743f, back.x, 1.6, back.z, turn);
    for (const side of [-1.3, 1.3]) {
      const leg = local(side, 0);
      batch.box(0.2, 1.0, 1.0, 0x2b2f3a, leg.x, 0.5, leg.z, turn);
    }
  }
  const furniture = batch.build();
  if (furniture) scene.add(furniture);
  scene.add(fuse(globes));
  return (time) => {
    for (const animate of animations) animate(time);
  };
}

function addBumperCars(
  scene: THREE.Scene,
  data: TrackData,
  rink: NonNullable<FairgroundScenery['bumperCars']>,
): Animate {
  const [mx, my, mw, mh] = rink.rect;
  const from = mapToWorld(data, [mx, my]);
  const to = mapToWorld(data, [mx + mw, my + mh]);
  const x = (from.x + to.x) / 2;
  const z = (from.z + to.z) / 2;
  const width = to.x - from.x;
  const depth = to.z - from.z;
  const batch = createColorBatch();
  batch.box(width, 0.4, depth, 0x3a3f4b, x, 0.2, z);
  // Rubber-topped rails round the rink.
  for (const [w, d, bx, bz] of [
    [width, 0.5, x, from.z],
    [width, 0.5, x, to.z],
    [0.5, depth, from.x, z],
    [0.5, depth, to.x, z],
  ]) {
    batch.box(w, 1.0, d, 0xffd23f, bx, 0.6, bz);
    batch.box(w + 0.1, 0.25, d + 0.1, 0x2b2f3a, bx, 1.2, bz);
  }
  for (const sx of [from.x, to.x]) {
    for (const sz of [from.z, to.z])
      batch.box(0.35, CANOPY_HEIGHT, 0.35, 0xffffff, sx, CANOPY_HEIGHT / 2, sz);
  }
  // The ceiling grid the cars' poles touch.
  for (let k = 1; k < 4; k++) {
    batch.box(width, 0.08, 0.08, 0x8a939e, x, CANOPY_HEIGHT - 0.3, from.z + (depth * k) / 4);
  }
  const frame = batch.build();
  if (frame) scene.add(frame);
  const red = matte(0xff5a4e);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(width + 1, 0.5, depth + 1), [
    red,
    red,
    new THREE.MeshLambertMaterial({ map: stripeTexture('#ff5a4e', '#ffffff', 10, true) }),
    red,
    red,
    red,
  ]);
  canopy.position.set(x, CANOPY_HEIGHT, z);
  canopy.castShadow = true;
  scene.add(canopy);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 0.7, 1.4),
    new THREE.MeshLambertMaterial({ map: signTexture('BUMPER CARS', '#ffd23f', '#1d2433') }),
  );
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(from.x - 0.55, CANOPY_HEIGHT + 1.0, z);
  scene.add(sign);
  put(
    part(new THREE.BoxGeometry(0.3, 1.6, width * 0.72), matte(0xffd23f)),
    from.x - 0.4,
    CANOPY_HEIGHT + 1.0,
    z,
    scene,
  );

  const cars = BUMPER_COLORS.slice(0, rink.cars).map((color, k) => {
    const car = new THREE.Group();
    put(softBox(1.9, 0.7, 2.6, 0.3, shiny(color, 70)), 0, 0.75, 0, car);
    const bumper = part(new THREE.TorusGeometry(1, 0.22, 6, 20), matte(0x2b2f3a));
    bumper.scale.set(1.0, 1.35, 1);
    bumper.rotation.x = Math.PI / 2;
    put(bumper, 0, 0.5, 0, car);
    put(part(new THREE.CylinderGeometry(0.05, 0.05, 6.0, 4), matte(0x8a939e)), 0, 3.9, -0.9, car);
    put(part(new THREE.SphereGeometry(0.33, 8, 6), matte(0xf2c9a0)), 0, 1.55, 0.2, car);
    put(part(new THREE.TorusGeometry(0.25, 0.05, 4, 10), matte(0x2b2f3a)), 0, 1.35, 0.75, car);
    fuse(shadowed(car));
    scene.add(car);
    return {
      car,
      x: x + (k - 2) * 2.2,
      z: z + (k % 2 ? 3 : -3),
      heading: k * 1.3,
      speed: BUMPER_BASE_SPEED + k * BUMPER_SPEED_STEP,
    };
  });
  const minX = from.x + RINK_MARGIN_X;
  const maxX = to.x - RINK_MARGIN_X;
  const minZ = from.z + RINK_MARGIN_Z;
  const maxZ = to.z - RINK_MARGIN_Z;
  let last = 0;
  const step = (time: number) => {
    const dt = Math.min(0.1, Math.max(0, time - last));
    last = time;
    for (const c of cars) {
      c.x += Math.sin(c.heading) * c.speed * dt;
      c.z += Math.cos(c.heading) * c.speed * dt;
      if (c.x < minX || c.x > maxX) {
        c.heading = -c.heading;
        c.x = Math.min(maxX, Math.max(minX, c.x));
      }
      if (c.z < minZ || c.z > maxZ) {
        c.heading = Math.PI - c.heading;
        c.z = Math.min(maxZ, Math.max(minZ, c.z));
      }
      c.car.position.set(c.x, 0.2, c.z);
      c.car.rotation.y = c.heading;
    }
  };
  step(0);
  return step;
}

function addFoodStand(
  scene: THREE.Scene,
  at: { x: number; z: number },
  label: string,
  color: string,
): void {
  const stand = new THREE.Group();
  put(softBox(5.4, 3.2, 3.4, 0.2, matte(0xf7e1a8)), 0, 1.6, 0, stand);
  put(part(new THREE.BoxGeometry(5.6, 0.3, 1.2), matte(0xffffff)), 0, 2.1, -1.9, stand);
  // Serving window and a striped skirt under the counter.
  put(part(new THREE.BoxGeometry(4.2, 1.2, 0.1), matte(0x3a2e26)), 0, 2.85, -1.72, stand);
  put(
    part(
      new THREE.BoxGeometry(5.4, 1.9, 0.1),
      new THREE.MeshLambertMaterial({ map: stripeTexture(color, '#ffffff', 12, true) }),
    ),
    0,
    0.95,
    -1.75,
    stand,
  );
  const awning = part(
    new THREE.BoxGeometry(6.0, 0.2, 2.6),
    new THREE.MeshLambertMaterial({ map: stripeTexture(color, '#ffffff', 8, true) }),
  );
  awning.rotation.x = 0.35;
  put(awning, 0, 4.1, -1.6, stand);
  for (const side of [-1, 1]) {
    put(
      part(new THREE.CylinderGeometry(0.1, 0.1, 4.4, 6), matte(0xffffff)),
      side * 2.8,
      2.2,
      -2.7,
      stand,
    );
  }
  // Two faces back to back, so the sign reads the right way from both sides.
  const signMaterial = new THREE.MeshLambertMaterial({
    map: signTexture(label, color, '#ffffff', 256, 64),
  });
  for (const [turn, z] of [
    [Math.PI, -1.72],
    [0, -1.68],
  ]) {
    put(
      new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.1), signMaterial),
      0,
      5.0,
      z,
      stand,
    ).rotation.y = turn;
  }
  // A treat on the counter: a popcorn tub or a cone.
  if (label.toUpperCase().includes('POP')) {
    put(
      part(new THREE.CylinderGeometry(0.35, 0.25, 0.7, 10), matte(0xff5a4e)),
      1.6,
      2.6,
      -2.0,
      stand,
    );
    put(part(new THREE.SphereGeometry(0.36, 8, 6), matte(0xfff3c4)), 1.6, 3.0, -2.0, stand);
  } else {
    put(
      part(new THREE.ConeGeometry(0.28, 0.8, 8), matte(0xd9a066)),
      1.6,
      2.65,
      -2.0,
      stand,
    ).rotation.x = Math.PI;
    put(part(new THREE.SphereGeometry(0.32, 8, 6), matte(0xf7b6c8)), 1.6, 3.15, -2.0, stand);
  }
  stand.position.set(at.x, 0, at.z);
  scene.add(fuse(shadowed(stand)));
}

function addEntrance(scene: THREE.Scene, at: { x: number; z: number }, text: string): void {
  const gate = new THREE.Group();
  for (const side of [-1, 1]) {
    put(softBox(1.6, 9, 1.6, 0.3, matte(0xff5a4e)), side * 8, 4.5, 0, gate);
    put(part(new THREE.ConeGeometry(1.2, 1.8, 8), matte(0xffd23f)), side * 8, 9.9, 0, gate);
    put(
      part(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 4), matte(0x5b4636)),
      side * 8,
      11.2,
      0,
      gate,
    );
    put(part(new THREE.BoxGeometry(0.05, 0.9, 1.4), matte(0x3a7bff)), side * 8, 11.4, 0.7, gate);
    // Ticket booths either side.
    put(softBox(3, 3.2, 2.6, 0.3, matte(0xfff7e0)), side * 11.5, 1.6, 0, gate);
    put(
      part(new THREE.ConeGeometry(2.3, 1.4, 4), matte(0x3a7bff)),
      side * 11.5,
      3.9,
      0,
      gate,
    ).rotation.y = Math.PI / 4;
  }
  const yellow = matte(0xffd23f);
  const face = new THREE.MeshLambertMaterial({ map: signTexture(text, '#ffd23f', '#1d2433') });
  put(
    new THREE.Mesh(new THREE.BoxGeometry(17, 2.4, 0.5), [
      yellow,
      yellow,
      yellow,
      yellow,
      face,
      face,
    ]),
    0,
    8.2,
    0,
    gate,
  );
  // A row of bulbs along the sign.
  const bulb = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  for (let k = 0; k < 15; k++) {
    for (const side of [-0.3, 0.3]) {
      put(
        new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), bulb),
        -7.7 + k * 1.1,
        9.55,
        side,
        gate,
      );
    }
  }
  gate.position.set(at.x, 0, at.z);
  gate.rotation.y = Math.PI;
  scene.add(fuse(shadowed(gate)));
}

function addBalloons(scene: THREE.Scene, at: { x: number; z: number }): Animate {
  const bunch = new THREE.Group();
  const balloons = BALLOON_COLORS.map((color, k) => {
    const a = (k / BALLOON_COLORS.length) * Math.PI * 2;
    const balloon = part(new THREE.SphereGeometry(0.8, 14, 10), shiny(color, 90));
    balloon.scale.y = 1.15;
    balloon.position.set(Math.cos(a) * 0.9, BALLOON_HEIGHT + (k % 2) * 0.6, Math.sin(a) * 0.9);
    bunch.add(balloon);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 6.4, 3), matte(0x5b4636));
    string.position.set(Math.cos(a) * 0.45, 3.6, Math.sin(a) * 0.45);
    bunch.add(string);
    return balloon;
  });
  // The seller's cart.
  put(softBox(1.4, 1.2, 1.0, 0.15, matte(0xf6efe0)), 0, 0.6, 0, bunch);
  fuse(bunch, balloons);
  bunch.position.set(at.x, 0, at.z);
  scene.add(bunch);
  return (time) => {
    balloons.forEach((balloon, k) => {
      balloon.position.y = BALLOON_HEIGHT + (k % 2) * 0.6 + Math.sin(time * 1.3 + k) * BALLOON_BOB;
    });
  };
}
