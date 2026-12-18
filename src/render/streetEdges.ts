// A street circuit's edges: red-and-white barriers on both sides (solid, with
// a white cap) and paved sidewalks behind them with a stone kerb, all off the
// raised overpass, which has its own parapets. Where a tight bend would fold
// a sidewalk or kerb over itself, that stretch is left out.

import type { Track } from '../sim/track';
import type { BarrierData, SidewalkData } from '../sim/trackData';
import { ribbon, wall } from './ribbons';
import type * as THREE from 'three';

const BARRIER_RED = 0xff5a4e;
const BARRIER_WHITE = 0xffffff;
/** Half the barrier's thickness, units. */
const BARRIER_HALF_THICKNESS = 0.08;
/** Barriers start this far above the road so they meet the border cleanly, units. */
const BARRIER_LIFT = 0.02;
/** Road raised more than this is the overpass, units. */
const RAISED_HEIGHT = 0.3;
const SIDEWALK_LIFT = 0.025;
const KERB_COLOR = 0xb9a888;
const KERB_HEIGHT = 0.12;
/** A sidewalk edge closer than its offset minus this to the centerline is folding over, units. */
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
  const { cumulative } = track.centerLane;
  const low = (i: number) => elevation[i] <= RAISED_HEIGHT;

  if (barriers) {
    const stripe = (i: number) =>
      Math.floor(cumulative[i] / barriers.stripe) % 2 ? BARRIER_RED : BARRIER_WHITE;
    const top = (i: number) => elevation[i] + barriers.height;
    const bottom = (i: number) => elevation[i] + BARRIER_LIFT;
    const options = { only: low, castShadow: true };
    for (const side of [-1, 1]) {
      for (const face of [-1, 1]) {
        scene.add(
          wall(
            track,
            side * (barriers.offset + face * BARRIER_HALF_THICKNESS),
            top,
            bottom,
            stripe,
            options,
          ),
        );
      }
      const middle = side * barriers.offset;
      scene.add(
        ribbon(
          track,
          middle - BARRIER_HALF_THICKNESS,
          middle + BARRIER_HALF_THICKNESS,
          barriers.height,
          () => BARRIER_WHITE,
          options,
        ),
      );
    }
  }

  if (sidewalks) {
    for (const side of [-1, 1]) {
      const outer = unfolded(track, side * sidewalks.to);
      const only = (i: number) => low(i) && outer[i];
      const [from, to] = [side * sidewalks.from, side * sidewalks.to].sort((a, b) => a - b);
      const color = parseInt(sidewalks.color.slice(1), 16);
      scene.add(
        ribbon(track, from, to, SIDEWALK_LIFT, () => color, {
          only,
          layer: SIDEWALK_LAYER,
        }),
      );
      scene.add(
        wall(
          track,
          side * sidewalks.to,
          (i) => elevation[i] + KERB_HEIGHT,
          (i) => elevation[i] - SIDEWALK_LIFT,
          KERB_COLOR,
          { only, castShadow: false },
        ),
      );
    }
  }
}
