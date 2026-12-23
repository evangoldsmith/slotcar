// A street circuit's edges: painted concrete barriers on both sides and
// slabbed sidewalks behind them with a stone kerb, all off the raised
// overpass, which has its own parapets. Where a tight bend would fold a
// barrier or a sidewalk over itself, that stretch is left out.

import * as THREE from 'three';
import type { Track } from '../sim/track';
import type { BarrierData, SidewalkData } from '../sim/trackData';
import { profileStrip, type ProfilePoint } from './ribbons';
import { barrierTexture, sidewalkTexture } from './textures/street';

/** Half the barrier's thickness at its top and foot, units. */
const BARRIER_HALF_TOP = 0.07;
const BARRIER_HALF_FOOT = 0.13;
/** Barriers start this far above the road so they meet the border cleanly, units. */
const BARRIER_LIFT = 0.02;
/** Road raised more than this is the overpass, units. */
const RAISED_HEIGHT = 0.3;
const SIDEWALK_LIFT = 0.06;
/** Sidewalk covered by one repeat of its picture, units. */
const SIDEWALK_TILE = 3.6;
/** The lit scale brightens upward faces: slabs are painted this much darker than they should look. */
const SIDEWALK_SHADE = 0.66;
/** An edge closer than its offset minus this to the centerline is folding over, units. */
const FOLD_TOLERANCE = 0.1;
/** Fold checks look this many samples either way along the road. */
const FOLD_SEARCH_SAMPLES = 80;
/** Draw order of the sidewalk among the road's flat layers (see ribbons.ts). */
const SIDEWALK_LAYER = 1;

/**
 * True for samples whose point `offset` out (signed) is no closer to the
 * nearby centerline than `offset`: not on the inside of a bend too tight for it.
 */
function unfolded(track: Track, offset: number): boolean[] {
  const { centerline, normals } = track;
  const n = centerline.length;
  return centerline.map((p, i) => {
    const x = p.x + normals[i].x * offset;
    const z = p.z + normals[i].z * offset;
    const limit = (Math.abs(offset) - FOLD_TOLERANCE) ** 2;
    for (let k = -FOLD_SEARCH_SAMPLES; k <= FOLD_SEARCH_SAMPLES; k++) {
      const q = centerline[(i + k + n) % n];
      if ((q.x - x) ** 2 + (q.z - z) ** 2 < limit) return false;
    }
    return true;
  });
}

export function addStreetEdges(
  scene: THREE.Scene,
  track: Track,
  barriers: BarrierData | null,
  sidewalks: SidewalkData | null,
): void {
  const { elevation } = track;
  const low = (i: number) => elevation[i] <= RAISED_HEIGHT;

  if (barriers) {
    const top = barriers.height;
    for (const side of [-1, 1]) {
      const line = side * barriers.offset;
      const clear = unfolded(track, line);
      // In from the road: up the face, over the rounded top and down the back.
      const profile: ProfilePoint[] = [
        { at: line - side * BARRIER_HALF_FOOT, lift: BARRIER_LIFT, u: 0 },
        { at: line - side * (BARRIER_HALF_TOP + 0.02), lift: top * 0.4, u: 0.18 },
        { at: line - side * BARRIER_HALF_TOP, lift: top - 0.03, u: 0.38 },
        { at: line - side * (BARRIER_HALF_TOP - 0.03), lift: top, u: 0.42 },
        { at: line + side * (BARRIER_HALF_TOP - 0.03), lift: top, u: 0.58 },
        { at: line + side * BARRIER_HALF_TOP, lift: top - 0.03, u: 0.62 },
        { at: line + side * BARRIER_HALF_FOOT, lift: BARRIER_LIFT, u: 1 },
      ];
      scene.add(
        profileStrip(
          track,
          profile,
          new THREE.MeshLambertMaterial({ map: barrierTexture(), vertexColors: true }),
          { tile: barriers.stripe * 2, only: (i) => low(i) && clear[i], castShadow: true },
        ),
      );
    }
  }

  if (sidewalks) {
    const color = parseInt(sidewalks.color.slice(1), 16);
    for (const side of [-1, 1]) {
      const outer = unfolded(track, side * sidewalks.to);
      const kerb = side * 0.02;
      scene.add(
        profileStrip(
          track,
          [
            { at: side * sidewalks.from, lift: SIDEWALK_LIFT, u: 0 },
            { at: side * (sidewalks.to - 0.2), lift: SIDEWALK_LIFT, u: 0.88 },
            { at: side * sidewalks.to, lift: SIDEWALK_LIFT, u: 0.98 },
            { at: side * sidewalks.to + kerb, lift: -0.02, u: 1 },
          ],
          new THREE.MeshLambertMaterial({ map: sidewalkTexture(color), vertexColors: true }),
          {
            tile: SIDEWALK_TILE,
            shade: () => SIDEWALK_SHADE,
            only: (i) => low(i) && outer[i],
            layer: SIDEWALK_LAYER,
          },
        ),
      );
    }
  }
}
