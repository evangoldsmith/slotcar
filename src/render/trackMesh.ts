// The track itself: plastic border, red-and-white curbs on corners, the dark
// racing surface, silver braids and black slots for each lane, the
// start/finish checkers and the gantry over the line.

import * as THREE from 'three';
import type { Track } from '../sim/track';
import { flatMaterial } from './materials';

const BORDER_COLOR = 0xefe6d2;
/** How far the plastic border extends past each edge of the racing surface, units. */
const BORDER_OVERHANG = 1.0;
const CURB_RED = 0xff5a4e;
const CURB_WHITE = 0xffffff;
/** Width of each curb strip beyond the racing surface, units. */
const CURB_WIDTH = 0.55;
/** Curbs are striped where the centerline's |curvature| exceeds this, 1/units. */
const CURB_MIN_CURVATURE = 0.045;
/** Length of each red or white curb stripe, units. */
const CURB_STRIPE_LENGTH = 1.1;
const SURFACE_COLOR = 0x4b5160;
const BRAID_COLOR = 0xc8ccd4;
/** Braids run from this far to this far either side of each slot, units. */
const BRAID_INNER = 0.18;
const BRAID_OUTER = 0.42;
const SLOT_COLOR = 0x15171c;
/** Half the width of each slot, units. */
const SLOT_HALF_WIDTH = 0.07;

/** Heights of each layer, stacked so they never z-fight, units. */
const HEIGHT = {
  border: 0.02,
  curb: 0.035,
  surface: 0.04,
  braid: 0.047,
  slot: 0.05,
  checkers: 0.055,
};

const CHECKER_DEPTH = 1.1;
const GANTRY_POST_SIZE = 0.4;
const GANTRY_POST_HEIGHT = 4.2;
/** Posts stand this far beyond each edge of the racing surface, units. */
const GANTRY_POST_OUTSET = 1.4;
const GANTRY_BANNER_HEIGHT = 4.0;
const GANTRY_BANNER_EXTRA_WIDTH = 3.2;
const GANTRY_BANNER_COLOR = 0xff5a4e;

/**
 * A flat strip that follows the centerline from offset `from` to offset `to`
 * (along the normals), at height `y`, colored per sample.
 */
function addRibbon(
  scene: THREE.Scene,
  track: Track,
  from: number,
  to: number,
  y: number,
  colorAt: (index: number) => number,
  receiveShadow = true,
): void {
  const { centerline, normals } = track;
  const n = centerline.length;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const color = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const p = centerline[i];
    const normal = normals[i];
    positions.push(p.x + normal.x * from, y, p.z + normal.z * from);
    positions.push(p.x + normal.x * to, y, p.z + normal.z * to);
    color.set(colorAt(i));
    colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    const j = (i + 1) % n;
    indices.push(2 * i, 2 * j, 2 * i + 1, 2 * i + 1, 2 * j, 2 * j + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  mesh.receiveShadow = receiveShadow;
  scene.add(mesh);
}

function checkerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  const square = 8;
  for (let i = 0; i < canvas.width / square; i++) {
    for (let j = 0; j < canvas.height / square; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff';
      ctx.fillRect(i * square, j * square, square, square);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

function addStartLine(scene: THREE.Scene, track: Track): void {
  const width = track.definition.width;
  const halfWidth = width / 2;
  const start = track.centerline[0];
  const normal = track.normals[0];
  const acrossTrack = Math.atan2(normal.x, normal.z) + Math.PI / 2;

  const checkers = new THREE.Mesh(
    new THREE.PlaneGeometry(width, CHECKER_DEPTH),
    new THREE.MeshLambertMaterial({ map: checkerTexture() }),
  );
  checkers.rotation.x = -Math.PI / 2;
  checkers.rotation.z = acrossTrack;
  checkers.position.set(start.x, HEIGHT.checkers, start.z);
  checkers.receiveShadow = true;
  scene.add(checkers);

  const postGeometry = new THREE.BoxGeometry(
    GANTRY_POST_SIZE,
    GANTRY_POST_HEIGHT,
    GANTRY_POST_SIZE,
  );
  const postMaterial = flatMaterial(0xffffff);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(postGeometry, postMaterial);
    const out = (halfWidth + GANTRY_POST_OUTSET) * side;
    post.position.set(start.x + normal.x * out, GANTRY_POST_HEIGHT / 2, start.z + normal.z * out);
    post.castShadow = true;
    scene.add(post);
  }
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(width + GANTRY_BANNER_EXTRA_WIDTH, 0.9, 0.3),
    flatMaterial(GANTRY_BANNER_COLOR),
  );
  banner.position.set(start.x, GANTRY_BANNER_HEIGHT, start.z);
  banner.rotation.y = acrossTrack;
  banner.castShadow = true;
  scene.add(banner);
}

export function addTrackMesh(scene: THREE.Scene, track: Track): void {
  const halfWidth = track.definition.width / 2;
  const { curvature, cumulative } = track.centerLane;

  addRibbon(
    scene,
    track,
    -halfWidth - BORDER_OVERHANG,
    halfWidth + BORDER_OVERHANG,
    HEIGHT.border,
    () => BORDER_COLOR,
  );

  const curbColor = (i: number) =>
    Math.abs(curvature[i]) > CURB_MIN_CURVATURE
      ? Math.floor(cumulative[i] / CURB_STRIPE_LENGTH) % 2
        ? CURB_RED
        : CURB_WHITE
      : CURB_WHITE;
  addRibbon(scene, track, halfWidth, halfWidth + CURB_WIDTH, HEIGHT.curb, curbColor);
  addRibbon(scene, track, -halfWidth - CURB_WIDTH, -halfWidth, HEIGHT.curb, curbColor);

  addRibbon(scene, track, -halfWidth, halfWidth, HEIGHT.surface, () => SURFACE_COLOR);

  for (const offset of track.definition.laneOffsets) {
    addRibbon(
      scene,
      track,
      offset - BRAID_OUTER,
      offset - BRAID_INNER,
      HEIGHT.braid,
      () => BRAID_COLOR,
      false,
    );
    addRibbon(
      scene,
      track,
      offset + BRAID_INNER,
      offset + BRAID_OUTER,
      HEIGHT.braid,
      () => BRAID_COLOR,
      false,
    );
    addRibbon(
      scene,
      track,
      offset - SLOT_HALF_WIDTH,
      offset + SLOT_HALF_WIDTH,
      HEIGHT.slot,
      () => SLOT_COLOR,
      false,
    );
  }

  addStartLine(scene, track);
}
