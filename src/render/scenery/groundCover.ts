// Small growth over the ground near the road, thickest at the verge: tufts,
// flowers in clumps, bushes, ferns, stones, logs. Seeded, and only on free
// ground (site.ts). Everything is instanced and skipped when out of view.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import type { Site } from '../../sim/site';
import type { HeightField } from '../../sim/terrain';
import type { Track } from '../../sim/track';
import { byDetail } from '../detail';
import { leafTint, plant, type PlantKind } from './foliage';
import { addCopies, standing, type Copy } from './instances';
import { bladeMaterial, shapeMaterial } from './shapes';

export interface Cover {
  kind: PlantKind;
  count: number;
  /** Nearest and farthest from the centerline, units. */
  band: readonly [number, number];
  scale: readonly [number, number];
  /** Room it needs and takes, units. 0 for grass, which only stays off what is built. */
  radius?: number;
  /** Grows in groups of this many, spread over `spread` units. */
  clump?: number;
  spread?: number;
  /** Only where the ground is between these heights, units. */
  heights?: readonly [number, number];
}

const FLAT_KINDS: readonly PlantKind[] = ['tuft', 'tallTuft', 'dryTuft'];
/** Phones draw this share of it. */
const LIGHT_SHARE = 0.35;
/** Steeper ground than this over a unit grows nothing big, units. */
const MAX_SLOPE = 0.9;

export function addGroundCover(
  scene: THREE.Scene,
  track: Track,
  site: Site,
  covers: readonly Cover[],
  seed: number,
  ground: HeightField = () => 0,
): void {
  const random = createRng(seed);
  const share = byDetail(1, LIGHT_SHARE);
  const solid = shapeMaterial();
  const blades = bladeMaterial();
  const n = track.centerline.length;
  for (const cover of covers) {
    const copies: Copy[] = [];
    const clump = cover.clump ?? 1;
    const radius = cover.radius ?? 0;
    const wanted = Math.round((cover.count * share) / clump);
    for (let k = 0; k < wanted; k++) {
      for (let attempt = 0; attempt < 5; attempt++) {
        const i = Math.floor(random() * n);
        const side = random() < 0.5 ? 1 : -1;
        const [near, far] = cover.band;
        const out = near + random() ** 1.7 * (far - near);
        const cx = track.centerline[i].x + track.normals[i].x * side * out;
        const cz = track.centerline[i].z + track.normals[i].z * side * out;
        if (site.roadDistance(cx, cz) < near || !site.isFree(cx, cz, Math.max(0.2, radius)))
          continue;
        for (let m = 0; m < clump; m++) {
          const reach = m === 0 ? 0 : (cover.spread ?? 1) * Math.sqrt(random());
          const around = random() * Math.PI * 2;
          const x = cx + Math.cos(around) * reach;
          const z = cz + Math.sin(around) * reach;
          if (m > 0 && (site.roadDistance(x, z) < near || !site.isFree(x, z, 0.2))) continue;
          const y = ground(x, z);
          if (cover.heights && (y < cover.heights[0] || y > cover.heights[1])) continue;
          if (
            radius > 0.3 &&
            Math.abs(ground(x + 1, z) - y) + Math.abs(ground(x, z + 1) - y) > MAX_SLOPE
          )
            continue;
          const size = cover.scale[0] + random() * (cover.scale[1] - cover.scale[0]);
          copies.push({
            matrix: standing(x, y - 0.02, z, random() * Math.PI * 2, [
              size,
              size * (0.85 + random() * 0.3),
              size,
            ]),
            tint: leafTint(random, 0.24),
          });
          if (radius > 0) site.claim(x, z, radius * size);
        }
        break;
      }
    }
    const flat = FLAT_KINDS.includes(cover.kind);
    addCopies(scene, plant(cover.kind), flat ? blades : solid, copies, {
      castShadow: !flat && radius >= 0.6,
      receiveShadow: true,
      // Small things are lost in the distance: only draw them up close.
      ...(radius >= 0.6
        ? {}
        : { cell: 32, reach: flat ? byDetail(...BLADE_REACH) : byDetail(...SMALL_REACH) }),
    });
  }
}

/** Grass and flowers are drawn up to this far off, and stones and mushrooms a little farther, units. */
const BLADE_REACH = [85, 45] as const;
const SMALL_REACH = [130, 65] as const;

/** Meadow and woodland floor. */
export const WOODLAND_COVER: readonly Cover[] = [
  { kind: 'bush', count: 170, band: [6.5, 26], scale: [0.7, 1.5], radius: 0.7 },
  { kind: 'berryBush', count: 46, band: [6.5, 24], scale: [0.7, 1.2], radius: 0.7 },
  { kind: 'flowerBush', count: 40, band: [6.5, 22], scale: [0.7, 1.2], radius: 0.7 },
  { kind: 'fern', count: 300, band: [6, 26], scale: [0.7, 1.4], clump: 3, spread: 1.6 },
  { kind: 'log', count: 16, band: [8, 24], scale: [0.8, 1.2], radius: 1.2 },
  { kind: 'stump', count: 22, band: [7, 24], scale: [0.8, 1.2], radius: 0.6 },
  { kind: 'mushrooms', count: 60, band: [5.6, 18], scale: [0.8, 1.5], clump: 2, spread: 0.8 },
  { kind: 'stone', count: 120, band: [5.4, 24], scale: [0.4, 1.5], radius: 0.4 },
  { kind: 'daisies', count: 480, band: [5, 20], scale: [0.7, 1.1], clump: 8, spread: 1.7 },
  { kind: 'buttercups', count: 380, band: [5, 20], scale: [0.7, 1.1], clump: 8, spread: 1.7 },
  { kind: 'poppies', count: 260, band: [5, 18], scale: [0.7, 1.1], clump: 7, spread: 1.4 },
  { kind: 'bluebells', count: 260, band: [6, 22], scale: [0.7, 1.1], clump: 9, spread: 1.6 },
  { kind: 'tuft', count: 8200, band: [4.1, 19], scale: [0.7, 1.35] },
  { kind: 'tallTuft', count: 1500, band: [5, 24], scale: [0.7, 1.3], clump: 4, spread: 0.9 },
];

/** Mountain meadow low down, thinning to scrub and stones. */
export const ALPINE_COVER: readonly Cover[] = [
  { kind: 'bush', count: 150, band: [6.5, 26], scale: [0.6, 1.3], radius: 0.7, heights: [-5, 9] },
  {
    kind: 'berryBush',
    count: 40,
    band: [6.5, 24],
    scale: [0.6, 1.1],
    radius: 0.7,
    heights: [-5, 9],
  },
  { kind: 'dryBush', count: 150, band: [6, 24], scale: [0.5, 1.1], radius: 0.6, heights: [7, 15] },
  {
    kind: 'fern',
    count: 160,
    band: [6, 24],
    scale: [0.7, 1.3],
    clump: 3,
    spread: 1.6,
    heights: [-5, 8],
  },
  { kind: 'log', count: 12, band: [8, 24], scale: [0.8, 1.2], radius: 1.2, heights: [-5, 9] },
  { kind: 'stump', count: 18, band: [7, 24], scale: [0.8, 1.2], radius: 0.6, heights: [-5, 10] },
  { kind: 'stone', count: 420, band: [5, 26], scale: [0.4, 2], radius: 0.4 },
  { kind: 'stoneB', count: 380, band: [5, 26], scale: [0.4, 1.7], radius: 0.4, heights: [6, 40] },
  {
    kind: 'daisies',
    count: 520,
    band: [5, 20],
    scale: [0.7, 1.1],
    clump: 8,
    spread: 1.7,
    heights: [-5, 11],
  },
  {
    kind: 'buttercups',
    count: 420,
    band: [5, 20],
    scale: [0.7, 1.1],
    clump: 8,
    spread: 1.7,
    heights: [-5, 11],
  },
  {
    kind: 'bluebells',
    count: 420,
    band: [5, 22],
    scale: [0.7, 1.1],
    clump: 9,
    spread: 1.6,
    heights: [-5, 13],
  },
  { kind: 'tuft', count: 7600, band: [4.6, 19], scale: [0.7, 1.35], heights: [-5, 12] },
  { kind: 'dryTuft', count: 2200, band: [4.6, 20], scale: [0.7, 1.3], heights: [6, 16] },
];

/** Dry grass, scrub and red stones on the sand. */
export const DESERT_COVER: readonly Cover[] = [
  { kind: 'dryBush', count: 190, band: [5.6, 30], scale: [0.45, 1.05], radius: 0.6 },
  {
    kind: 'redStone',
    count: 620,
    band: [4.7, 30],
    scale: [0.25, 1.1],
    radius: 0.3,
    clump: 4,
    spread: 1.3,
  },
  { kind: 'dryTuft', count: 3400, band: [4.6, 28], scale: [0.7, 1.4], clump: 6, spread: 1.7 },
  { kind: 'poppies', count: 260, band: [5, 24], scale: [0.7, 1.1], clump: 9, spread: 1.6 },
];

/** A park's lawn: short grass, flowers in patches and a few bushes. */
export const PARK_COVER: readonly Cover[] = [
  { kind: 'bush', count: 60, band: [7, 30], scale: [0.6, 1.1], radius: 0.7 },
  { kind: 'flowerBush', count: 60, band: [7, 30], scale: [0.6, 1.1], radius: 0.7 },
  { kind: 'daisies', count: 520, band: [5, 30], scale: [0.7, 1.05], clump: 9, spread: 1.6 },
  { kind: 'poppies', count: 300, band: [5, 28], scale: [0.7, 1.05], clump: 9, spread: 1.4 },
  { kind: 'buttercups', count: 320, band: [5, 28], scale: [0.7, 1.05], clump: 9, spread: 1.5 },
  { kind: 'tuft', count: 6200, band: [4.6, 24], scale: [0.65, 1.15] },
];
