// The desert's smaller pieces, where the sim's layout put them: saguaro
// cacti, boulders, wireframe tumbleweeds, the dry riverbed, the warning
// signs before each crest, and the roadside diner with its sign and water
// tower. Cacti and the diner are merged color batches; boulders share the
// layered rock look.

import * as THREE from 'three';
import { parsePath } from '../../sim/path';
import { nearestSample } from '../../sim/pathTrack';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import type { DesertScenery } from '../../sim/themes/desertData';
import type { DesertLayout } from '../../sim/themes/desertLayout';
import { flatMaterial } from '../materials';
import { createColorBatch } from '../scenery/colorBatch';
import { boulderGeometry, createRockBatch } from './rock';

const CACTUS_COLOR = 0x4f9a5a;
const CACTUS_RIB_COLOR = 0x447f4c;
const TUMBLEWEED_COLOR = 0xb98a52;
const SIGN_COLOR = 0xffd23f;
const SIGN_EDGE_COLOR = 0x1d2433;
const POST_COLOR = 0x5b6272;
/** Warning signs stand this far past the road's edge, and this many samples before the crest's ramp. */
const SIGN_OUTSET = 2.2;
const SIGN_LEAD_SAMPLES = 14;
/** The road counts as climbing a crest above this height, units. */
const CREST_START = 0.02;
const RIVERBED_LIFT = 0.012;

const DINER_WALL = 0xf7e1a8;
const DINER_ROOF = 0xff5a4e;
const DINER_WINDOW = 0x93cbe6;
const DINER_DOOR = 0x9c6a3c;
const TANK_COLOR = 0xcfd3da;

function addCacti(scene: THREE.Scene, layout: DesertLayout): void {
  const batch = createColorBatch();
  const trunk = new THREE.CylinderGeometry(0.34, 0.4, 1, 7);
  const tip = new THREE.SphereGeometry(0.34, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  const matrix = new THREE.Matrix4();
  const holder = new THREE.Matrix4();
  const piece = (
    geometry: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    rotZ = 0,
  ) => {
    matrix
      .makeRotationZ(rotZ)
      .scale(new THREE.Vector3(sx, sy, sx))
      .setPosition(x, y, z);
    batch.add(geometry, color, holder.clone().multiply(matrix));
  };
  for (const cactus of layout.cacti) {
    holder
      .makeRotationY(cactus.turn)
      .scale(new THREE.Vector3(cactus.scale, cactus.scale, cactus.scale))
      .setPosition(cactus.at.x, 0, cactus.at.z);
    piece(trunk, CACTUS_COLOR, 0, 1.7, 0, 1, 3.4);
    piece(tip, CACTUS_COLOR, 0, 3.4, 0, 1, 1);
    // Darker ribs down the trunk.
    for (const rib of [-1, 1]) {
      batch.add(
        new THREE.BoxGeometry(0.08, 3.2, 0.08),
        CACTUS_RIB_COLOR,
        holder.clone().multiply(matrix.makeTranslation(rib * 0.3, 1.7, 0.18)),
      );
    }
    cactus.arms.forEach((height, k) => {
      const side = k === 0 ? 1 : -1;
      piece(trunk, CACTUS_COLOR, side * 0.55, height, 0, 0.7, 0.8, Math.PI / 2);
      piece(trunk, CACTUS_COLOR, side * 0.92, height + 0.6, 0, 0.7, 1.3);
      piece(tip, CACTUS_COLOR, side * 0.92, height + 1.25, 0, 0.7, 0.7);
    });
  }
  const mesh = batch.build();
  if (mesh) scene.add(mesh);
}

function addBoulders(scene: THREE.Scene, layout: DesertLayout, desert: DesertScenery): void {
  const batch = createRockBatch({
    layers: desert.rockColors,
    cap: desert.rockCap,
    layerHeight: 0.7,
  });
  for (const b of layout.boulders) {
    batch.add(
      boulderGeometry(
        b.at.x,
        b.radius * 0.45,
        b.at.z,
        new THREE.Vector3(b.radius * 1.15, b.radius * (0.7 + (b.tilt % 1) * 0.3), b.radius),
        b.turn,
      ),
    );
  }
  const mesh = batch.build();
  if (mesh) scene.add(mesh);
}

function addTumbleweeds(scene: THREE.Scene, layout: DesertLayout): void {
  const material = new THREE.MeshLambertMaterial({ color: TUMBLEWEED_COLOR, wireframe: true });
  const geometry = new THREE.IcosahedronGeometry(0.55, 1);
  for (const at of layout.tumbleweeds) {
    const weed = new THREE.Mesh(geometry, material);
    weed.position.set(at.x, 0.55, at.z);
    weed.rotation.set(at.x, at.z, 0);
    scene.add(weed);
  }
}

function addRiverbed(scene: THREE.Scene, data: TrackData, desert: DesertScenery): void {
  const riverbed = desert.riverbed;
  if (!riverbed) return;
  const points = parsePath(riverbed.path, false).map((p) => mapToWorld(data, p));
  const half = riverbed.width / 2;
  const positions: number[] = [];
  const indices: number[] = [];
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = (b.z - a.z) / length;
    const nz = -(b.x - a.x) / length;
    // The bed narrows to a point at both ends and wanders in width.
    const along = i / (points.length - 1);
    const width =
      half * Math.min(1, Math.sin(Math.PI * along) * 3) * (0.8 + 0.3 * Math.sin(i * 0.7));
    positions.push(p.x + nx * width, RIVERBED_LIFT, p.z + nz * width);
    positions.push(p.x - nx * width, RIVERBED_LIFT, p.z - nz * width);
    if (i < points.length - 1)
      indices.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const bed = new THREE.Mesh(
    geometry,
    flatMaterial(riverbed.color, {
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

function signTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('2D canvas is not available');
  c.fillStyle = '#ff5a4e';
  c.fillRect(0, 0, 256, 96);
  c.strokeStyle = '#fff7e0';
  c.lineWidth = 6;
  c.strokeRect(6, 6, 244, 84);
  c.fillStyle = '#fff7e0';
  c.font = 'bold 60px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 128, 52);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

/** The diner: walls, a red roof band, a window strip and door, the sign on a pole, and the water tower. */
function addDiner(scene: THREE.Scene, data: TrackData, desert: DesertScenery): void {
  const diner = desert.diner;
  if (!diner) return;
  const at = mapToWorld(data, diner.center);
  const width = diner.size[0] * data.map.scale;
  const depth = diner.size[1] * data.map.scale;
  const batch = createColorBatch();
  batch.box(width, 3, depth, DINER_WALL, at.x, 1.5, at.z);
  batch.box(width + 0.6, 0.5, depth + 0.6, DINER_ROOF, at.x, 3.25, at.z);
  batch.box(width + 0.2, 0.3, depth + 0.2, DINER_ROOF, at.x, 0.15, at.z);
  // Windows on the two long sides, and a door facing the road.
  for (const side of [-1, 1]) {
    batch.box(7, 0.9, 0.12, DINER_WINDOW, at.x, 1.7, at.z + side * (depth / 2 + 0.02));
  }
  batch.box(0.12, 2.1, 1.2, DINER_DOOR, at.x + width / 2 + 0.02, 1.05, at.z);
  batch.box(0.25, 4.6, 0.25, POST_COLOR, at.x + width / 2 + 1, 2.3, at.z);
  if (diner.waterTower) {
    const tx = at.x - width / 2 - 1.6;
    const tz = at.z - 2;
    for (const sx of [-0.9, 0.9]) {
      for (const sz of [-0.9, 0.9]) batch.box(0.18, 4, 0.18, POST_COLOR, tx + sx, 2, tz + sz);
    }
    batch.add(
      new THREE.CylinderGeometry(1.4, 1.4, 2.4, 12),
      TANK_COLOR,
      new THREE.Matrix4().makeTranslation(tx, 5.2, tz),
    );
    batch.add(
      new THREE.ConeGeometry(1.6, 0.9, 12),
      DINER_ROOF,
      new THREE.Matrix4().makeTranslation(tx, 6.85, tz),
    );
  }
  const mesh = batch.build();
  if (mesh) scene.add(mesh);
  // Two faces back to back, so the sign reads the right way from both sides.
  const face = new THREE.MeshLambertMaterial({ map: signTexture(diner.sign) });
  for (const turn of [Math.PI / 2, -Math.PI / 2]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.9), face);
    sign.position.set(at.x + width / 2 + 1 + Math.sin(turn) * 0.02, 5.6, at.z);
    sign.rotation.y = turn;
    sign.castShadow = true;
    scene.add(sign);
  }
}

export function addDesertProps(
  scene: THREE.Scene,
  track: Track,
  data: TrackData,
  desert: DesertScenery,
  layout: DesertLayout,
): void {
  addCacti(scene, layout);
  addBoulders(scene, layout, desert);
  addTumbleweeds(scene, layout);
  addRiverbed(scene, data, desert);
  addCrestSigns(scene, track, data);
  addDiner(scene, data, desert);
}
