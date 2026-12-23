// Theme Park's boundary: a decorative fairground fence in place of a hedge.
// Painted posts in turn red, yellow, blue and teal with white plinths and
// gold ball finials; white picket panels whose tops swoop up between posts;
// strings of bunting sagging from post to post; and flower planters at
// every few posts. It stays open at the entrance, the grandstand and
// wherever the track runs close. One merged mesh.

import * as THREE from 'three';
import { chunked } from '../chunks';
import type { FencePost } from '../../sim/themes/fairgroundLayout';
import { createColorBatch, type ColorBatch } from '../scenery/colorBatch';

const POST_COLORS = [0xff5a4e, 0xffd23f, 0x3a7bff, 0x2ec4b6];
const PENNANT_COLORS = [0xff5a4e, 0xffd23f, 0x3a7bff, 0xffffff, 0x4f9a5a, 0x9b6bff];
const FLOWER_COLORS = [0xff5a8a, 0xffd23f, 0xffffff, 0xff8a3a, 0xb06bff];
const RAILING_COLOR = 0xfaf6ee;
const PLINTH_COLOR = 0xf6efe0;
const GOLD = 0xd9b45a;
const ROPE_COLOR = 0x6b5b4b;
const PLANTER_COLOR = 0x8b5a2b;
const LEAF_COLOR = 0x4f9a5a;
/** Posts: size, height and the plinth at their foot, units. */
const POST_SIZE = 0.4;
const POST_HEIGHT = 2.5;
const PLINTH_SIZE = 0.6;
const PLINTH_HEIGHT = 0.35;
const FINIAL_RADIUS = 0.26;
/** Pickets: width, spacing, and height at the posts and extra height mid-panel, units. */
const PICKET_WIDTH = 0.12;
const PICKET_SPACING = 0.42;
const PICKET_HEIGHT = 1.35;
const PICKET_SWOOP = 0.4;
const RAIL_HEIGHTS = [0.35, 1.15];
/** Bunting: rope at the post tops sagging this far mid-span, and pennants per span. */
const ROPE_SAG = 0.55;
const ROPE_SEGMENTS = 6;
const PENNANTS = 5;
/** Pennant half-width (the cone's radius before flattening) and length, units. */
const PENNANT_WIDTH = 0.25;
const PENNANT_LENGTH = 0.6;
/** A planter beside every this many posts, set this far in front of the fence, units. */
const PLANTER_EVERY = 4;
const PLANTER_INSET = 1.1;
const FLOWERS = 7;

export function addParkFence(scene: THREE.Scene, posts: readonly FencePost[]): void {
  const batch = createColorBatch();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const ball = new THREE.SphereGeometry(1, 10, 8);
  // A flat triangle pointing down, for the pennants.
  const pennant = new THREE.ConeGeometry(1, 1, 3);
  pennant.rotateX(Math.PI);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const place = (
    geometry: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    turn = 0,
    tilt = 0,
  ) => {
    rotation.setFromAxisAngle(up, turn);
    if (tilt !== 0)
      rotation.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt));
    matrix.compose(position.set(x, y, z), rotation, scale.set(sx, sy, sz));
    batch.add(geometry, color, matrix);
  };

  posts.forEach((post, i) => {
    const { x, z } = post.at;
    batch.box(
      PLINTH_SIZE,
      PLINTH_HEIGHT,
      PLINTH_SIZE,
      PLINTH_COLOR,
      x,
      PLINTH_HEIGHT / 2,
      z,
      post.turn,
    );
    batch.box(
      POST_SIZE,
      POST_HEIGHT,
      POST_SIZE,
      POST_COLORS[i % POST_COLORS.length],
      x,
      POST_HEIGHT / 2,
      z,
      post.turn,
    );
    batch.box(POST_SIZE + 0.12, 0.12, POST_SIZE + 0.12, GOLD, x, POST_HEIGHT, z, post.turn);
    place(
      ball,
      GOLD,
      x,
      POST_HEIGHT + FINIAL_RADIUS,
      z,
      FINIAL_RADIUS,
      FINIAL_RADIUS,
      FINIAL_RADIUS,
    );
    if (i % PLANTER_EVERY === 0) addPlanter(batch, ball, post, i);

    const next = posts[i + 1];
    if (!post.railToNext || !next) return;
    addPanel(batch, place, unitBox, pennant, post, next, i);
  });
  unitBox.dispose();
  ball.dispose();
  pennant.dispose();
  const fence = batch.build();
  if (fence) scene.add(chunked(fence, 32));
}

type Place = (
  geometry: THREE.BufferGeometry,
  color: number,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  turn?: number,
  tilt?: number,
) => void;

function addPanel(
  batch: ColorBatch,
  place: Place,
  unitBox: THREE.BufferGeometry,
  pennant: THREE.BufferGeometry,
  from: FencePost,
  to: FencePost,
  index: number,
): void {
  const dx = to.at.x - from.at.x;
  const dz = to.at.z - from.at.z;
  const span = Math.hypot(dx, dz);
  const turn = from.turn;
  const at = (f: number) => ({ x: from.at.x + dx * f, z: from.at.z + dz * f });
  const inner = span - POST_SIZE;
  // Rails.
  const middle = at(0.5);
  for (const height of RAIL_HEIGHTS) {
    batch.box(inner, 0.1, 0.1, RAILING_COLOR, middle.x, height, middle.z, turn);
  }
  // Pickets, taller toward the middle of the panel.
  const pickets = Math.max(1, Math.floor(inner / PICKET_SPACING));
  for (let k = 0; k < pickets; k++) {
    const f = (POST_SIZE / 2 + ((k + 0.5) * inner) / pickets) / span;
    const height = PICKET_HEIGHT + PICKET_SWOOP * Math.sin(Math.PI * f);
    const p = at(f);
    batch.box(PICKET_WIDTH, height, 0.06, RAILING_COLOR, p.x, 0.15 + height / 2, p.z, turn);
    place(
      unitBox,
      RAILING_COLOR,
      p.x,
      0.15 + height,
      p.z,
      PICKET_WIDTH * 0.7,
      PICKET_WIDTH * 0.7,
      0.06,
      turn,
      Math.PI / 4,
    );
  }
  // A swooping top rail following the picket tips.
  for (let k = 0; k < ROPE_SEGMENTS; k++) {
    const f0 = k / ROPE_SEGMENTS;
    const f1 = (k + 1) / ROPE_SEGMENTS;
    const y0 = 0.15 + PICKET_HEIGHT + PICKET_SWOOP * Math.sin(Math.PI * f0) - 0.08;
    const y1 = 0.15 + PICKET_HEIGHT + PICKET_SWOOP * Math.sin(Math.PI * f1) - 0.08;
    const p = at((f0 + f1) / 2);
    const length = span / ROPE_SEGMENTS;
    place(
      unitBox,
      RAILING_COLOR,
      p.x,
      (y0 + y1) / 2,
      p.z,
      Math.hypot(length, y1 - y0),
      0.09,
      0.09,
      turn,
      Math.atan2(y1 - y0, length),
    );
  }
  // Bunting: a sagging rope from finial to finial, with pennants hanging from it.
  const ropeY = (f: number) => POST_HEIGHT - 0.05 - ROPE_SAG * 4 * f * (1 - f);
  for (let k = 0; k < ROPE_SEGMENTS; k++) {
    const f0 = k / ROPE_SEGMENTS;
    const f1 = (k + 1) / ROPE_SEGMENTS;
    const p = at((f0 + f1) / 2);
    const length = span / ROPE_SEGMENTS;
    const rise = ropeY(f1) - ropeY(f0);
    place(
      unitBox,
      ROPE_COLOR,
      p.x,
      (ropeY(f0) + ropeY(f1)) / 2,
      p.z,
      Math.hypot(length, rise),
      0.04,
      0.04,
      turn,
      Math.atan2(rise, length),
    );
  }
  for (let k = 0; k < PENNANTS; k++) {
    const f = (k + 1) / (PENNANTS + 1);
    const p = at(f);
    const color = PENNANT_COLORS[(index * PENNANTS + k) % PENNANT_COLORS.length];
    place(
      pennant,
      color,
      p.x,
      ropeY(f) - PENNANT_LENGTH / 2,
      p.z,
      PENNANT_WIDTH,
      PENNANT_LENGTH,
      0.03,
      turn,
    );
  }
}

function addPlanter(
  batch: ColorBatch,
  ball: THREE.BufferGeometry,
  post: FencePost,
  index: number,
): void {
  // Planters sit on the park side of the fence. The sides are walked
  // clockwise on the map, so local +z of the post's turn points inward.
  const inward = { x: Math.sin(post.turn), z: Math.cos(post.turn) };
  const x = post.at.x + inward.x * PLANTER_INSET;
  const z = post.at.z + inward.z * PLANTER_INSET;
  batch.box(1.6, 0.7, 0.8, PLANTER_COLOR, x, 0.35, z, post.turn);
  batch.box(1.7, 0.1, 0.9, 0xa8743f, x, 0.72, z, post.turn);
  const matrix = new THREE.Matrix4();
  for (let k = 0; k < FLOWERS; k++) {
    const along = (k / (FLOWERS - 1) - 0.5) * 1.3;
    const fx = x + Math.cos(post.turn) * along;
    const fz = z - Math.sin(post.turn) * along;
    const leaf = 0.24 + (k % 2) * 0.05;
    matrix.makeScale(leaf, leaf * 0.8, leaf).setPosition(fx, 0.88, fz);
    batch.add(ball, LEAF_COLOR, matrix);
    const bloom = 0.15;
    matrix.makeScale(bloom, bloom, bloom).setPosition(fx, 1.08 + (k % 3) * 0.05, fz);
    batch.add(ball, FLOWER_COLORS[(index + k) % FLOWER_COLORS.length], matrix);
  }
}
