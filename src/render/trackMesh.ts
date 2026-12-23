// The track itself: plastic border, red-and-white curbs, the dark racing
// surface, silver braids and black slots for each lane, the start/finish
// checkers and the gantry over the line. Everything sits at the road's height.
// The demo circuit stripes curbs on corners only. A JSON track stripes them
// all the way round if its data asks for curbs (Pinewood) or has none at all
// (Summit), and its flat strips cast shadows (so the bridge does).

import * as THREE from 'three';
import type { Track } from '../sim/track';
import { flatMaterial } from './materials';
import { ribbon } from './ribbons';

const BORDER_COLOR = 0xefe6d2;
/** A street circuit's border is pale concrete; the desert's is sandy. */
const CITY_BORDER_COLOR = 0xcfd3da;
const DESERT_BORDER_COLOR = 0xf4e2c2;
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
/** Slots this far apart or more are drawn full size, units; closer ones shrink to match. */
const FULL_SIZE_SPACING = 2.4;

/** How big to draw slots and braids, 1 for full size, from the closest two slots. */
function slotSize(offsets: readonly number[]): number {
  const sorted = [...offsets].sort((a, b) => a - b);
  const gaps = sorted.slice(1).map((offset, i) => offset - sorted[i]);
  return Math.min(1, ...gaps.map((gap) => gap / FULL_SIZE_SPACING));
}

/**
 * Draw order of the stacked layers, so they never flicker from afar (see
 * ribbons.ts). The heights above keep them apart up close.
 */
const LAYER = { border: 1, curb: 2, surface: 2, braid: 3, slot: 4, checkers: 5 };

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
    new THREE.MeshLambertMaterial({
      map: checkerTexture(),
      polygonOffset: true,
      polygonOffsetFactor: -LAYER.checkers,
      polygonOffsetUnits: -LAYER.checkers * 2,
    }),
  );
  checkers.rotation.x = -Math.PI / 2;
  checkers.rotation.z = acrossTrack;
  const ground = track.elevation[0];
  checkers.position.set(start.x, ground + HEIGHT.checkers, start.z);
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
    post.position.set(
      start.x + normal.x * out,
      ground + GANTRY_POST_HEIGHT / 2,
      start.z + normal.z * out,
    );
    post.castShadow = true;
    scene.add(post);
  }
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(width + GANTRY_BANNER_EXTRA_WIDTH, 0.9, 0.3),
    flatMaterial(GANTRY_BANNER_COLOR),
  );
  banner.position.set(start.x, ground + GANTRY_BANNER_HEIGHT, start.z);
  banner.rotation.y = acrossTrack;
  banner.castShadow = true;
  scene.add(banner);
}

export function addTrackMesh(scene: THREE.Scene, track: Track): void {
  const halfWidth = track.definition.width / 2;
  const { curvature, cumulative } = track.centerLane;
  const definition = track.definition;
  const path = definition.kind === 'path';
  const curbs = definition.kind === 'path' ? definition.data.curbs : true;
  const flat = (layer: number) => ({ castShadow: path, layer });
  const lines = (layer: number) => ({ castShadow: false, receiveShadow: false, layer });

  scene.add(
    ribbon(
      track,
      -halfWidth - BORDER_OVERHANG,
      halfWidth + BORDER_OVERHANG,
      HEIGHT.border,
      () =>
        definition.theme === 'city'
          ? CITY_BORDER_COLOR
          : definition.theme === 'desert'
            ? DESERT_BORDER_COLOR
            : BORDER_COLOR,
      flat(LAYER.border),
    ),
  );

  const stripe = (i: number) =>
    Math.floor(cumulative[i] / CURB_STRIPE_LENGTH) % 2 ? CURB_RED : CURB_WHITE;
  const curbColor = (i: number) =>
    path || Math.abs(curvature[i]) > CURB_MIN_CURVATURE ? stripe(i) : CURB_WHITE;
  if (curbs) {
    scene.add(
      ribbon(track, halfWidth, halfWidth + CURB_WIDTH, HEIGHT.curb, curbColor, flat(LAYER.curb)),
    );
    scene.add(
      ribbon(track, -halfWidth - CURB_WIDTH, -halfWidth, HEIGHT.curb, curbColor, flat(LAYER.curb)),
    );
  }

  scene.add(
    ribbon(track, -halfWidth, halfWidth, HEIGHT.surface, () => SURFACE_COLOR, flat(LAYER.surface)),
  );

  const size = slotSize(track.definition.laneOffsets);
  for (const offset of track.definition.laneOffsets) {
    const braid = () => BRAID_COLOR;
    scene.add(
      ribbon(
        track,
        offset - BRAID_OUTER * size,
        offset - BRAID_INNER * size,
        HEIGHT.braid,
        braid,
        lines(LAYER.braid),
      ),
    );
    scene.add(
      ribbon(
        track,
        offset + BRAID_INNER * size,
        offset + BRAID_OUTER * size,
        HEIGHT.braid,
        braid,
        lines(LAYER.braid),
      ),
    );
    scene.add(
      ribbon(
        track,
        offset - SLOT_HALF_WIDTH * size,
        offset + SLOT_HALF_WIDTH * size,
        HEIGHT.slot,
        () => SLOT_COLOR,
        lines(LAYER.slot),
      ),
    );
  }

  addStartLine(scene, track);
}
