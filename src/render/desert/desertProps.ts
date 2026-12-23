// The desert's smaller pieces: saguaro cacti, boulders, tumbleweeds, the
// cracked riverbed and the warning signs before each crest, where the sim's
// layout put them, then telegraph poles and smaller plants on whatever
// ground is left, and buzzards overhead. The diner is in diner.ts.

import * as THREE from 'three';
import { parsePath } from '../../sim/path';
import { nearestSample } from '../../sim/pathTrack';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import type { DesertScenery } from '../../sim/themes/desertData';
import type { DesertLayout } from '../../sim/themes/desertLayout';
import { createRng } from '../../sim/rng';
import type { Site } from '../../sim/site';
import type { Vec2 } from '../../sim/vec';
import { byDetail } from '../detail';
import { createColorBatch } from '../scenery/colorBatch';
import { leafTint } from '../scenery/foliage';
import { addCopies, standing, type Copy } from '../scenery/instances';
import { shapeMaterial, shapeOf } from '../scenery/shapes';
import { cachedTextures, paintedTexture, tileNoise } from '../textures/noise';
import {
  agave,
  barrelCactus,
  cowSkull,
  joshuaTree,
  ocotillo,
  pricklyPear,
  saguaroArm,
  saguaroTrunk,
  tumbleweed,
} from './desertPlants';
import { addDiner } from './diner';
import { boulderGeometry, createRockBatch } from './rock';

/** Small plants and litter: shape, how many, radius of the ground each takes, sizes and least distance from the road. */
const SCRUB: readonly {
  shape: () => THREE.BufferGeometry;
  count: number;
  radius: number;
  scale: readonly [number, number];
  from: number;
}[] = [
  { shape: joshuaTree, count: 26, radius: 0.9, scale: [0.9, 1.5], from: 6.5 },
  { shape: ocotillo, count: 30, radius: 0.6, scale: [0.8, 1.25], from: 6 },
  { shape: pricklyPear, count: 60, radius: 0.6, scale: [0.8, 1.5], from: 5.2 },
  { shape: agave, count: 60, radius: 0.5, scale: [0.7, 1.3], from: 5.2 },
  { shape: barrelCactus, count: 60, radius: 0.45, scale: [0.6, 1.2], from: 5 },
  { shape: tumbleweed, count: 0, radius: 0.5, scale: [0.8, 1.2], from: 5 },
  { shape: cowSkull, count: 7, radius: 0.4, scale: [0.9, 1.2], from: 5 },
];
const SCRUB_SEED = 541;
/** Telegraph lines cross the canyon between these map points. */
const TELEGRAPH: readonly (readonly [readonly [number, number], readonly [number, number]])[] = [
  [
    [70, 250],
    [640, 330],
  ],
];
const POLE_SPACING = 9;
const POLE_HEIGHT = 5.4;
const POLE_ROAD_GAP = 5;
const WIRE_STEPS = 8;
const BUZZARDS = 6;
const SIGN_COLOR = 0xffd23f;
const SIGN_EDGE_COLOR = 0x1d2433;
const POST_COLOR = 0x5b6272;
/** Warning signs stand this far past the road's edge, and this many samples before the crest's ramp. */
const SIGN_OUTSET = 2.2;
const SIGN_LEAD_SAMPLES = 14;
/** The road counts as climbing a crest above this height, units. */
const CREST_START = 0.02;
const RIVERBED_LIFT = 0.012;
/** One picture of cracked mud runs this far along the bed, units. */
const RIVERBED_TILE = 5;

const keep = cachedTextures();
/** Dried mud split into plates, fading out toward both banks. */
const mudTexture = () =>
  keep('mud', () =>
    paintedTexture(256, 512, (c, w, h) => {
      const random = createRng(547);
      const spots = Array.from({ length: 90 }, () => [
        random() * w,
        random() * h,
        0.86 + random() * 0.24,
      ]);
      const image = c.createImageData(w, h);
      const stain = tileNoise(256, 7, 4, 557);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let near = Infinity;
          let next = Infinity;
          let shade = 1;
          for (const [sx, sy, tone] of spots) {
            const dy = Math.min(Math.abs(y - sy), h - Math.abs(y - sy));
            const d = Math.hypot(x - sx, dy);
            if (d < near) {
              next = near;
              near = d;
              shade = tone;
            } else if (d < next) next = d;
          }
          const crack = Math.min(1, (next - near) / 3.2);
          const noise = stain[(y % 256) * 256 + x];
          const tone = shade * (0.42 + 0.58 * crack) * (0.86 + noise * 0.28);
          const bank = Math.min(x, w - x) / (w / 2) + (noise - 0.5) * 0.5;
          const at = (y * w + x) * 4;
          image.data[at] = 172 * tone;
          image.data[at + 1] = 136 * tone;
          image.data[at + 2] = 98 * tone;
          image.data[at + 3] = Math.max(0, Math.min(1, (bank - 0.12) * 3.2)) * 255;
        }
      }
      c.putImageData(image, 0, 0);
    }),
  );

/** The saguaros, and smaller plants and litter scattered between them. */
function addCacti(scene: THREE.Scene, layout: DesertLayout): void {
  const trunks: Copy[] = [];
  const arms: Copy[] = [];
  const local = new THREE.Matrix4();
  for (const { at, turn, scale, arms: heights } of layout.cacti) {
    const shade = 0.88 + (Math.abs(at.x * 7.3 + at.z * 3.1) % 1) * 0.26;
    const tint = new THREE.Color(shade * 1.03, shade, shade * 0.96);
    const holder = standing(at.x, -0.05, at.z, turn, scale);
    trunks.push({ matrix: holder, tint });
    heights.forEach((height, k) => {
      local.makeRotationY(k === 0 ? 0 : Math.PI).setPosition(0, height, 0);
      arms.push({ matrix: holder.clone().multiply(local), tint });
    });
  }
  const material = shapeMaterial();
  const options = { castShadow: true, receiveShadow: true };
  addCopies(scene, saguaroTrunk(), material, trunks, options);
  addCopies(scene, saguaroArm(), material, arms, options);
}

/** Small plants and litter wherever there is room off the road. */
function addScrub(scene: THREE.Scene, site: Site): void {
  const random = createRng(SCRUB_SEED);
  const { minX, maxX, minZ, maxZ } = site.bounds;
  const material = shapeMaterial();
  for (const { shape, count, radius, scale, from } of SCRUB) {
    const copies: Copy[] = [];
    const wanted = Math.round(count * byDetail(1, 0.55));
    for (let tries = 0; tries < wanted * 40 && copies.length < wanted; tries++) {
      const x = minX + random() * (maxX - minX);
      const z = minZ + random() * (maxZ - minZ);
      const size = scale[0] + random() * (scale[1] - scale[0]);
      if (site.roadDistance(x, z) < from + radius * size || !site.isFree(x, z, radius * size))
        continue;
      site.claim(x, z, radius * size);
      copies.push({
        matrix: standing(x, -0.02, z, random() * 6.3, size),
        tint: leafTint(random, 0.2),
      });
    }
    addCopies(scene, shape(), material, copies, { castShadow: true, receiveShadow: true });
  }
}

function addBoulders(scene: THREE.Scene, layout: DesertLayout, desert: DesertScenery): void {
  const batch = createRockBatch({
    layers: desert.rockColors,
    cap: desert.rockCap,
    beds: 5,
    grain: 2.6,
  });
  for (const b of layout.boulders) {
    batch.add(
      boulderGeometry(
        b.at.x,
        b.radius * 0.45,
        b.at.z,
        new THREE.Vector3(b.radius * 1.15, b.radius * (0.7 + (b.tilt % 1) * 0.3), b.radius),
        b.turn,
        1,
      ),
    );
  }
  const mesh = batch.build();
  if (mesh) scene.add(mesh);
}

/** Tumbleweeds: some lie still, a few roll across the sand. */
function addTumbleweeds(scene: THREE.Scene, layout: DesertLayout): (time: number) => void {
  const shape = tumbleweed();
  const material = shapeMaterial();
  addCopies(
    scene,
    shape,
    material,
    layout.tumbleweeds.map((at) => ({ matrix: standing(at.x, 0.5, at.z, at.x) })),
    { castShadow: true },
  );
  return () => {};
}

function addRiverbed(scene: THREE.Scene, data: TrackData, desert: DesertScenery): void {
  const riverbed = desert.riverbed;
  if (!riverbed) return;
  const points = parsePath(riverbed.path, false).map((p) => mapToWorld(data, p));
  const half = riverbed.width / 2;
  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];
  let travelled = 0;
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = (b.z - a.z) / length;
    const nz = -(b.x - a.x) / length;
    // The bed narrows to a point at both ends and wanders in width.
    const along = i / (points.length - 1);
    if (i > 0) travelled += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
    uvs.push(0, travelled / RIVERBED_TILE, 1, travelled / RIVERBED_TILE);
    const width =
      1.7 * half * Math.min(1, Math.sin(Math.PI * along) * 3) * (0.8 + 0.3 * Math.sin(i * 0.7));
    positions.push(p.x + nx * width, RIVERBED_LIFT, p.z + nz * width);
    positions.push(p.x - nx * width, RIVERBED_LIFT, p.z - nz * width);
    if (i < points.length - 1)
      indices.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const bed = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({
      map: mudTexture(),
      transparent: true,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    }),
  );
  bed.receiveShadow = true;
  scene.add(bed);
}

/** A yellow warning triangle on a post beside the road, before each crest's ramp. */
function addCrestSigns(scene: THREE.Scene, track: Track, data: TrackData): void {
  const n = track.centerline.length;
  const batch = createColorBatch();
  const triangle = new THREE.CylinderGeometry(0.75, 0.75, 0.12, 3);
  triangle.rotateX(Math.PI / 2);
  triangle.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(0.88, 0.88, 0.1, 3);
  rim.rotateX(Math.PI / 2);
  rim.rotateZ(Math.PI / 2);
  const matrix = new THREE.Matrix4();
  for (const crest of data.crests) {
    if (!crest.sign) continue;
    let i = nearestSample(track.centerline, mapToWorld(data, crest.at));
    for (let k = 0; k < n / 4 && track.elevation[(i - 1 + n) % n] > CREST_START; k++) {
      i = (i - 1 + n) % n;
    }
    i = (i - SIGN_LEAD_SAMPLES + n) % n;
    const p = track.centerline[i];
    const normal = track.normals[i];
    const out = data.width / 2 + SIGN_OUTSET;
    const x = p.x + normal.x * out;
    const z = p.z + normal.z * out;
    const after = track.centerline[(i + 1) % n];
    // The sign faces drivers coming toward it.
    const turn = Math.atan2(p.x - after.x, p.z - after.z);
    batch.box(0.18, 2.2, 0.18, POST_COLOR, x, 1.1, z);
    matrix.makeRotationY(turn).setPosition(x, 2.4, z);
    batch.add(
      rim,
      SIGN_EDGE_COLOR,
      matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.03)),
    );
    batch.add(triangle, SIGN_COLOR, matrix);
  }
  const mesh = batch.build();
  if (mesh) scene.add(mesh);
}

/** Telegraph poles along a line of points, with sagging wires between them. */
function addTelegraph(scene: THREE.Scene, data: TrackData, site: Site): void {
  const poles: Vec2[] = [];
  for (const line of TELEGRAPH) {
    const [a, b] = line.map((p) => mapToWorld(data, p));
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const count = Math.round(length / POLE_SPACING);
    const batch = createColorBatch();
    const turn = Math.atan2(b.x - a.x, b.z - a.z);
    const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
    const wires: number[] = [];
    let last: Vec2 | null = null;
    for (let k = 0; k <= count; k++) {
      const at = { x: a.x + ((b.x - a.x) * k) / count, z: a.z + ((b.z - a.z) * k) / count };
      if (site.roadDistance(at.x, at.z) < POLE_ROAD_GAP || !site.isFree(at.x, at.z, 0.3)) continue;
      site.claim(at.x, at.z, 0.4);
      poles.push(at);
      batch.add(
        new THREE.CylinderGeometry(0.09, 0.14, POLE_HEIGHT + 0.4, 7),
        0x6e4f35,
        new THREE.Matrix4().makeTranslation(at.x, POLE_HEIGHT / 2 - 0.1, at.z),
      );
      for (const [lift, wide] of [
        [POLE_HEIGHT - 0.35, 1.9],
        [POLE_HEIGHT - 0.95, 1.5],
      ]) {
        batch.box(wide, 0.1, 0.1, 0x7d5b3e, at.x, lift, at.z, turn);
        for (const u of [-0.45, -0.25, 0.25, 0.45]) {
          batch.box(
            0.07,
            0.15,
            0.07,
            0x7fb0a4,
            at.x + uz * u * wide,
            lift + 0.12,
            at.z - ux * u * wide,
            turn,
          );
        }
      }
      if (last && Math.hypot(at.x - last.x, at.z - last.z) < POLE_SPACING * 2.4) {
        for (const u of [-0.86, 0.86]) {
          for (let s = 0; s < WIRE_STEPS; s++) {
            for (const t of [s / WIRE_STEPS, (s + 1) / WIRE_STEPS]) {
              wires.push(
                last.x + (at.x - last.x) * t + uz * u,
                POLE_HEIGHT - 0.2 - Math.sin(t * Math.PI) * 0.7,
                last.z + (at.z - last.z) * t - ux * u,
              );
            }
          }
        }
      }
      last = at;
    }
    const mesh = batch.build();
    if (mesh) scene.add(mesh);
    if (wires.length === 0) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    scene.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x3a3230 })));
  }
}

/** Buzzards wheeling high over the canyon. */
function addBuzzards(scene: THREE.Scene): (time: number) => void {
  const shape = shapeOf([
    { geometry: new THREE.ConeGeometry(0.12, 0.9, 5), color: 0x2f2622, turn: [-Math.PI / 2, 0, 0] },
    ...[-1, 1].map((side) => ({
      geometry: new THREE.BoxGeometry(1.15, 0.03, 0.4),
      color: 0x3a2e28,
      at: [side * 0.6, 0.12, 0] as const,
      turn: [0, side * -0.18, side * 0.2] as const,
    })),
  ]);
  const birds = new THREE.InstancedMesh(shape, shapeMaterial(), BUZZARDS);
  birds.frustumCulled = false;
  scene.add(birds);
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const size = new THREE.Vector3(1.3, 1.3, 1.3);
  return (time) => {
    for (let k = 0; k < BUZZARDS; k++) {
      const around = time * (0.13 + k * 0.012) + k * 1.4;
      const radius = 14 + k * 4.5;
      matrix.compose(
        at.set(
          Math.cos(around) * radius,
          24 + k * 2 + Math.sin(time * 0.3 + k),
          Math.sin(around) * radius - 8,
        ),
        turned.setFromEuler(euler.set(0, -around + Math.PI, 0.3, 'YXZ')),
        size,
      );
      birds.setMatrixAt(k, matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
  };
}

export function addDesertProps(
  scene: THREE.Scene,
  track: Track,
  data: TrackData,
  desert: DesertScenery,
  layout: DesertLayout,
): (time: number) => void {
  addCacti(scene, layout);
  addBoulders(scene, layout, desert);
  const weeds = addTumbleweeds(scene, layout);
  addRiverbed(scene, data, desert);
  addCrestSigns(scene, track, data);
  const diner = addDiner(scene, data, desert);
  const birds = addBuzzards(scene);
  return (time) => {
    weeds(time);
    diner(time);
    birds(time);
  };
}

/** What fills the ground left over once the crowds and stalls have taken their places. */
export function addDesertScatter(scene: THREE.Scene, data: TrackData, site: Site): void {
  addTelegraph(scene, data, site);
  addScrub(scene, site);
}
