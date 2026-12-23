// The track itself: the border with its rounded edge, raised red-and-white
// curbs, the racing surface with its rubber, braids and slots painted on
// (textures/road.ts), the worn ground beside it, the start line with a grid
// box per lane, and the gantry over the line. Everything sits at the road's
// height. The demo circuit has white curbs on its straights; a JSON track
// stripes them all the way round if its data asks for curbs, or has none at
// all (Summit, edged in stone). The bridge's shadow is cast by its deck (bridge.ts).

import * as THREE from 'three';
import { CAR_SCALE, ROAD_SURFACE_LIFT } from '../sim/tuning';
import type { Track } from '../sim/track';
import { addGantry } from './gantry';
import { byDetail } from './detail';
import { profileStrip, roadDecal, type ProfilePoint } from './ribbons';
import {
  borderTexture,
  checkerTexture,
  curbTexture,
  gridBoxTexture,
  ROAD_TILE_LENGTH,
  roadTexture,
  vergeTexture,
  type BorderStyle,
  type VergeStyle,
} from './textures/road';

const CURB_RED = 0xf4503f;
const CURB_WHITE = 0xf7f5ef;
/** Width of each curb beyond the racing surface, and how high its back edge stands, units. */
const CURB_WIDTH = 0.55;
const CURB_HEIGHT = 0.1;
/** Length of each red or white curb stripe, units. */
const CURB_STRIPE_LENGTH = 1.1;
/** Braids run from this far to this far either side of each slot, units. */
const BRAID_INNER = 0.18 * CAR_SCALE;
const BRAID_OUTER = 0.42 * CAR_SCALE;
/** Half the width of each slot, units. */
const SLOT_HALF_WIDTH = 0.07 * CAR_SCALE;

/** The border reaches this far past the racing surface (ROAD_BORDER in tuning.ts), its last stretch sloping down, units. */
const BORDER_WIDTH = 1;
const BORDER_BEVEL = 0.07;
/** The bevel ends this far below the road's base, out of sight, units. */
const BORDER_FOOT = -0.06;
/** Worn ground reaches this far past the border, units. */
const VERGE_WIDTH = 2.1;
const VERGE_LIFT = 0.008;
/** Road raised more than this over the ground has no worn ground beside it, units. */
const VERGE_MAX_RISE = 0.3;

/**
 * Draw order of the stacked layers, so they never flicker from afar (see
 * ribbons.ts). The heights below keep them apart up close.
 */
const LAYER = { verge: 0.5, border: 1, surface: 2, curb: 3, grid: 4, checkers: 5 };

/** Heights of each layer, stacked so they never z-fight, units. */
const HEIGHT = {
  border: 0.02,
  curb: 0.03,
  surface: ROAD_SURFACE_LIFT,
  grid: 0.05,
  checkers: 0.055,
};

const CHECKER_DEPTH = 1.2;
const CHECKER_ROWS = 4;
const CHECKER_COLUMNS = 16;
/** Grid boxes: how far behind the line the first is, the stagger to the next lane, length and width, units. */
const GRID_BOX = { back: 0.9, length: 2.1, width: 0.98 };

/** Rubber builds up where the road bends: the darkest shade, and the |curvature| that gives it, 1/units. */
const CORNER_SHADE = 0.8;
const CORNER_CURVATURE = 0.1;
/** Samples averaged for the corner shade, so it comes and goes smoothly. */
const SHADE_WINDOW = 24;

const VERGES: Partial<Record<string, VergeStyle>> = {
  woods: 'dirt',
  mountain: 'gravel',
  desert: 'sand',
  living: 'shade',
  fairground: 'gravel',
};
const BORDERS: Partial<Record<string, BorderStyle>> = {
  city: 'concrete',
  desert: 'sand',
  mountain: 'stone',
};

function texturedMaterial(
  map: THREE.Texture,
  options: THREE.MeshLambertMaterialParameters = {},
): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ map, vertexColors: true, ...options });
}

/** A darker shade through bends, eased in and out. */
function cornerShade(track: Track): (index: number) => number {
  const { curvature } = track.centerLane;
  const n = curvature.length;
  const at = (i: number) => Math.min(1, Math.abs(curvature[((i % n) + n) % n]) / CORNER_CURVATURE);
  let sum = 0;
  for (let k = -SHADE_WINDOW; k < SHADE_WINDOW; k++) sum += at(k);
  const shades = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    shades[i] = 1 - (1 - CORNER_SHADE) * (sum / (SHADE_WINDOW * 2));
    sum += at(i + SHADE_WINDOW) - at(i - SHADE_WINDOW);
  }
  return (i) => shades[i];
}

function addStartLine(scene: THREE.Scene, track: Track): void {
  const halfWidth = track.definition.width / 2;
  scene.add(
    roadDecal(
      track,
      -CHECKER_DEPTH / 2,
      CHECKER_DEPTH / 2,
      -halfWidth,
      halfWidth,
      HEIGHT.checkers,
      new THREE.MeshLambertMaterial({ map: checkerTexture(CHECKER_COLUMNS, CHECKER_ROWS) }),
      LAYER.checkers,
    ),
  );
  const box = new THREE.MeshLambertMaterial({
    map: gridBoxTexture(),
    transparent: true,
    depthWrite: false,
  });
  for (const lane of track.definition.laneOffsets) {
    const front = -CHECKER_DEPTH / 2 - GRID_BOX.back;
    scene.add(
      roadDecal(
        track,
        front - GRID_BOX.length,
        front,
        lane - GRID_BOX.width / 2,
        lane + GRID_BOX.width / 2,
        HEIGHT.grid,
        box,
        LAYER.grid,
      ),
    );
  }
}

/** Mirrors a right-hand profile to the left, keeping its points in order of offset. */
const mirrored = (profile: readonly ProfilePoint[]): ProfilePoint[] =>
  profile.map((p) => ({ ...p, at: -p.at })).reverse();

export function addTrackMesh(scene: THREE.Scene, track: Track): void {
  const definition = track.definition;
  const halfWidth = definition.width / 2;
  const curbs = definition.kind === 'path' ? definition.data.curbs : true;
  const theme = definition.kind === 'path' ? definition.theme : 'park';
  const shade = cornerShade(track);

  // The ground beside the road, wherever the road lies on it.
  const verge = VERGES[theme] ?? (theme === 'park' ? 'dirt' : undefined);
  const edge = halfWidth + BORDER_WIDTH;
  if (verge) {
    const ground = track.terrain.height;
    const low = track.centerline.map((p, i) => {
      const height = Math.max(
        ...[-1, 1].map((side) => {
          const out = side * edge;
          return (
            track.elevation[i] -
            ground(p.x + track.normals[i].x * out, p.z + track.normals[i].z * out)
          );
        }),
      );
      return height < VERGE_MAX_RISE && track.bump[i] < VERGE_MAX_RISE;
    });
    const columns = theme === 'mountain' ? 5 : 1;
    const profile = Array.from({ length: columns + 1 }, (_, k) => ({
      at: edge - 0.12 + ((VERGE_WIDTH + 0.12) * k) / columns,
      lift: VERGE_LIFT,
      u: 0.004 + (k / columns) * 0.992,
    }));
    const onTerrain = theme === 'mountain';
    for (const side of [profile, mirrored(profile)]) {
      const mesh = profileStrip(
        track,
        side,
        texturedMaterial(vergeTexture(verge), { transparent: true, depthWrite: false }),
        {
          tile: ROAD_TILE_LENGTH,
          only: (i) => low[i],
          ground: onTerrain ? (x, z) => ground(x, z) + 0.03 : undefined,
          layer: onTerrain ? LAYER.verge * 6 : LAYER.verge,
        },
      );
      mesh.renderOrder = 1;
      scene.add(mesh);
    }
  }

  // The border, down to its rounded outer edge. The middle is hidden by the road.
  const border: ProfilePoint[] = [
    { at: halfWidth - 0.05, lift: HEIGHT.border, u: 0 },
    { at: edge - BORDER_BEVEL, lift: HEIGHT.border, u: 0.93 },
    { at: edge - BORDER_BEVEL * 0.35, lift: HEIGHT.border - 0.012, u: 0.97 },
    { at: edge, lift: BORDER_FOOT, u: 1 },
  ];
  for (const side of [border, mirrored(border)]) {
    scene.add(
      profileStrip(track, side, texturedMaterial(borderTexture(BORDERS[theme] ?? 'plastic')), {
        tile: ROAD_TILE_LENGTH,
        litFlat: true,
        layer: LAYER.border,
      }),
    );
  }

  if (curbs) {
    const outer = halfWidth + CURB_WIDTH;
    const curb: ProfilePoint[] = [
      { at: halfWidth - 0.01, lift: HEIGHT.curb, u: 0 },
      { at: halfWidth + CURB_WIDTH * 0.3, lift: HEIGHT.curb + CURB_HEIGHT * 0.55, u: 0.3 },
      { at: outer - 0.24, lift: HEIGHT.curb + CURB_HEIGHT * 0.95, u: 0.6 },
      { at: outer - 0.16, lift: HEIGHT.curb + CURB_HEIGHT, u: 0.72 },
      { at: outer, lift: HEIGHT.border + 0.004, u: 1 },
    ];
    for (const side of [curb, mirrored(curb)]) {
      scene.add(
        profileStrip(track, side, texturedMaterial(curbTexture(CURB_RED, CURB_WHITE)), {
          tile: CURB_STRIPE_LENGTH * 2,
          softEdge: true,
          layer: LAYER.curb,
        }),
      );
    }
  }

  const slot = { braidInner: BRAID_INNER, braidOuter: BRAID_OUTER, slotHalf: SLOT_HALF_WIDTH };
  const columns = byDetail(4, 2);
  const surface = Array.from({ length: columns + 1 }, (_, k) => ({
    at: -halfWidth + (k / columns) * halfWidth * 2,
    lift: HEIGHT.surface,
    u: k / columns,
  }));
  scene.add(
    profileStrip(
      track,
      surface,
      texturedMaterial(roadTexture(halfWidth, definition.laneOffsets, slot)),
      { tile: ROAD_TILE_LENGTH, shade, layer: LAYER.surface },
    ),
  );

  addStartLine(scene, track);
  addGantry(scene, track);
}
