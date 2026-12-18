// Where Desert Canyon Run's scenery stands: the buttes of the canyon walls
// and the mesas, saguaro cacti, boulders and tumbleweeds. Scattered pieces
// keep clear of the road and out of the keep-out rectangles (the mesas, the
// diner, the grandstand, the arch and the tunnel). Seeded, so every player
// sees the same canyon; validate-tracks checks the cacti and boulders.

import { createRng } from '../rng';
import { distanceToCenterline } from '../scenery';
import type { Track } from '../track';
import { mapToWorld, type TrackData } from '../trackData';
import type { Vec2 } from '../vec';
import type { DesertScenery } from './desertData';

/** A flat-topped butte: a 7-sided prism stretched to these radii, units. */
export interface Butte {
  at: Vec2;
  radiusX: number;
  radiusZ: number;
  height: number;
  turn: number;
}

export interface Cactus {
  at: Vec2;
  scale: number;
  turn: number;
  /** Height of each arm's elbow above the ground, units before scaling (one or two arms). */
  arms: number[];
}

export interface Boulder {
  at: Vec2;
  radius: number;
  tilt: number;
  turn: number;
}

export interface DesertLayout {
  buttes: Butte[];
  cacti: Cactus[];
  boulders: Boulder[];
  tumbleweeds: Vec2[];
}

/** Radius each saguaro and tumbleweed takes, units (before scaling). */
export const CACTUS_RADIUS = 1;
export const TUMBLEWEED_RADIUS = 0.55;
/** Scattered props keep this far from the road's edge plus their own radius, units. */
const SCATTER_ROAD_GAP = 2.5;
/** Scattered props keep this much farther from a rock crest's top than its length, units. */
const RIDGE_KEEP_OUT = 3;
/** Scattered props stay inside this square of the map, map units from each edge. */
const SCATTER_MARGIN = 30;
/** The square scattered props are drawn from, units either side of the middle. */
const SCATTER_SPAN = 56;
const TUMBLEWEED_SPAN = 50;
/** Tries per piece before giving up on a free spot. */
const SCATTER_TRIES = 18;
/** Butte layers taper this share per layer, and three layers stack. */
export const BUTTE_LAYERS = 3;
/** Buttes along a ring wander this share of the step along it and this far across, map units. */
const RING_JITTER_ALONG = 0.5;
const RING_JITTER_ACROSS = 14;
/** Rings reach this far past the map's corners, map units. */
const RING_OVERHANG = 40;

export function desertLayout(data: TrackData, track: Track, desert: DesertScenery): DesertLayout {
  const scale = data.map.scale;
  const size = data.map.size;
  const halfWidth = data.width / 2;
  const toWorld = (p: readonly [number, number]) => mapToWorld(data, p);
  const toMap = (at: Vec2) => [at.x / scale + size / 2, at.z / scale + size / 2];

  const buttes: Butte[] = desert.mesas.map((mesa) => ({
    at: toWorld(mesa.center),
    radiusX: mesa.radii[0] * scale,
    radiusZ: mesa.radii[1] * scale,
    height: mesa.height,
    turn: 0,
  }));
  const canyonRandom = createRng(desert.canyon.seed);
  for (const ring of desert.canyon.rings) {
    const spots: [number, number][] = [];
    const far = size - ring.inset;
    for (let m = -RING_OVERHANG; m <= size + RING_OVERHANG; m += ring.step) {
      spots.push([m, ring.inset], [m, far]);
    }
    for (let m = ring.inset + ring.step; m <= far - ring.step; m += ring.step) {
      spots.push([ring.inset, m], [far, m]);
    }
    for (const [mx, my] of spots) {
      const at = toWorld([
        mx + (canyonRandom() - 0.5) * ring.step * RING_JITTER_ALONG,
        my + (canyonRandom() - 0.5) * RING_JITTER_ACROSS,
      ]);
      const radius = ring.size * (0.8 + canyonRandom() * 0.5);
      const stretch = 0.8 + canyonRandom() * 0.4;
      const height = ring.height[0] + canyonRandom() * (ring.height[1] - ring.height[0]);
      const turn = canyonRandom() * 3;
      if (distanceToCenterline(track, at) < halfWidth + desert.canyon.clearance + radius) continue;
      buttes.push({ at, radiusX: radius, radiusZ: radius * stretch, height, turn });
    }
  }

  const rockCrests = data.crests
    .filter((crest) => crest.rock)
    .map((crest) => ({ ...toWorld(crest.at), reach: crest.length * scale + RIDGE_KEEP_OUT }));
  const blocked = (at: Vec2, radius: number) => {
    const [mx, my] = toMap(at);
    const reach = radius / scale;
    if (mx < SCATTER_MARGIN || mx > size - SCATTER_MARGIN) return true;
    if (my < SCATTER_MARGIN || my > size - SCATTER_MARGIN) return true;
    for (const [x, y, w, h] of desert.keepOut) {
      if (mx > x - reach && mx < x + w + reach && my > y - reach && my < y + h + reach) return true;
    }
    // Off the rock ridges the road climbs over.
    for (const crest of rockCrests) {
      if (Math.hypot(at.x - crest.x, at.z - crest.z) < crest.reach + radius) return true;
    }
    return distanceToCenterline(track, at) < halfWidth + SCATTER_ROAD_GAP + radius;
  };

  const cactusRandom = createRng(desert.cacti.seed);
  const cacti: Cactus[] = [];
  const cactus = (at: Vec2, scale: number) => {
    const arms = cactusRandom() < 0.65 ? 2 : 1;
    cacti.push({
      at,
      scale,
      turn: cactusRandom() * Math.PI * 2,
      arms: Array.from({ length: arms }, () => 1.2 + cactusRandom() * 0.9),
    });
  };
  for (const p of desert.cacti.fixed) {
    const at = toWorld(p);
    const scale = 0.9 + cactusRandom() * 0.4;
    if (!blocked(at, CACTUS_RADIUS * scale)) cactus(at, scale);
  }
  for (
    let t = 0, placed = 0;
    t < desert.cacti.count * SCATTER_TRIES && placed < desert.cacti.count;
    t++
  ) {
    const at = {
      x: (cactusRandom() - 0.5) * SCATTER_SPAN * 2,
      z: (cactusRandom() - 0.5) * SCATTER_SPAN * 2,
    };
    const scale = 0.7 + cactusRandom() * 0.5;
    if (blocked(at, CACTUS_RADIUS * scale)) continue;
    cactus(at, scale);
    placed++;
  }

  const boulderRandom = createRng(desert.boulders.seed);
  const boulders: Boulder[] = [];
  for (
    let t = 0;
    t < desert.boulders.count * SCATTER_TRIES && boulders.length < desert.boulders.count;
    t++
  ) {
    const at = {
      x: (boulderRandom() - 0.5) * SCATTER_SPAN * 2,
      z: (boulderRandom() - 0.5) * SCATTER_SPAN * 2,
    };
    const radius = 0.5 + boulderRandom() * 1.1;
    const tilt = boulderRandom() * 3;
    const turn = boulderRandom() * 3;
    if (blocked(at, radius)) continue;
    boulders.push({ at, radius, tilt, turn });
  }

  const weedRandom = createRng(desert.tumbleweeds.seed);
  const tumbleweeds: Vec2[] = [];
  for (
    let t = 0;
    t < desert.tumbleweeds.count * SCATTER_TRIES && tumbleweeds.length < desert.tumbleweeds.count;
    t++
  ) {
    const at = {
      x: (weedRandom() - 0.5) * TUMBLEWEED_SPAN * 2,
      z: (weedRandom() - 0.5) * TUMBLEWEED_SPAN * 2,
    };
    if (!blocked(at, TUMBLEWEED_RADIUS)) tumbleweeds.push(at);
  }
  return { buttes, cacti, boulders, tumbleweeds };
}
