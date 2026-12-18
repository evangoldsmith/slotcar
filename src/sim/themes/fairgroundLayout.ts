// Where Theme Park's scattered scenery stands: the posts of the fairground
// fence around the park (open at the entrance and the grandstand, and
// wherever the track passes close), the park's own trees, the woods outside
// the fence, and the lines of standing fans. Seeded, so every player sees
// the same park.

import { createRng } from '../rng';
import { distanceToCenterline } from '../scenery';
import type { Track } from '../track';
import { mapToWorld, type TrackData } from '../trackData';
import type { Vec2 } from '../vec';
import type { Rect } from './jsonReader';
import type { FairgroundScenery } from './fairgroundData';

export interface FencePost {
  at: Vec2;
  /** True if a railing runs from this post to the next one along the same side. */
  railToNext: boolean;
  /** Turn of the railing to the next post, radians about the vertical axis. */
  turn: number;
}

export interface ParkTree {
  at: Vec2;
  scale: number;
  pine: boolean;
  /** Turn about the vertical axis, radians. */
  turn: number;
}

export interface StandingFan {
  at: Vec2;
  /** Turn to face the middle of the park, radians. */
  facing: number;
}

export interface FairgroundLayout {
  fence: FencePost[];
  trees: ParkTree[];
  fans: StandingFan[];
}

/** Fence posts and park trees keep this far past the road's edge, units. */
const FENCE_ROAD_GAP = 2.5;
const TREE_ROAD_GAP = 3;
/** Park trees are between these sizes. */
const TREE_MIN_SCALE = 1;
const TREE_SCALE_RANGE = 0.3;
const OUTER_TREE_SCALE_RANGE = 1;
/** Tries per outer tree before giving up. */
const OUTER_TREE_TRIES = 12;
/** One standing fan per this many map units of a fan line, spread back up to this far. */
const FAN_SPACING = 9;
const FAN_DEPTH = 22;
const FAN_JITTER = 0.6;
const LAYOUT_SEED = 23;

function insideRect([x, y, w, h]: Rect, px: number, py: number): boolean {
  return px > x && px < x + w && py > y && py < y + h;
}

export function fairgroundLayout(
  data: TrackData,
  track: Track,
  park: FairgroundScenery,
): FairgroundLayout {
  const halfWidth = track.definition.width / 2;
  const world = (x: number, y: number): Vec2 => mapToWorld(data, [x, y]);
  const random = createRng(LAYOUT_SEED);

  const fence: FencePost[] = [];
  if (park.fence) {
    const { inset, spacing, gaps } = park.fence;
    const near = inset;
    const far = data.map.size - inset;
    // Four sides, each walked from one corner to the next.
    const sides: [number, number, number, number][] = [
      [near, near, far, near],
      [far, near, far, far],
      [far, far, near, far],
      [near, far, near, near],
    ];
    for (const [ax, ay, bx, by] of sides) {
      const length = Math.hypot(bx - ax, by - ay);
      const count = Math.round(length / spacing);
      const start = world(ax, ay);
      const end = world(bx, by);
      const turn = Math.atan2(-(end.z - start.z), end.x - start.x);
      const kept: (FencePost | null)[] = [];
      for (let k = 0; k <= count; k++) {
        const f = k / count;
        const mx = ax + (bx - ax) * f;
        const my = ay + (by - ay) * f;
        const at = world(mx, my);
        const open =
          gaps.some((gap) => insideRect(gap, mx, my)) ||
          distanceToCenterline(track, at) < halfWidth + FENCE_ROAD_GAP;
        kept.push(open ? null : { at, railToNext: false, turn });
      }
      kept.forEach((post, k) => {
        if (!post) return;
        // The last post of a side is the first of the next, so skip it.
        if (k === count) return;
        post.railToNext = kept[k + 1] !== null;
        fence.push(post);
      });
    }
  }

  const trees: ParkTree[] = [];
  for (const [x, y] of park.trees) {
    const at = world(x, y);
    if (distanceToCenterline(track, at) < halfWidth + TREE_ROAD_GAP) continue;
    trees.push({
      at,
      scale: TREE_MIN_SCALE + random() * TREE_SCALE_RANGE,
      pine: false,
      turn: random() * Math.PI * 2,
    });
  }
  if (park.outerTrees) {
    const { count, seed, area, exclude } = park.outerTrees;
    const outer = createRng(seed);
    for (
      let attempt = 0, placed = 0;
      attempt < count * OUTER_TREE_TRIES && placed < count;
      attempt++
    ) {
      const mx = area[0] + outer() * area[2];
      const my = area[1] + outer() * area[3];
      const scale = TREE_MIN_SCALE + outer() * OUTER_TREE_SCALE_RANGE;
      const pine = outer() < 0.5;
      if (insideRect(exclude, mx, my)) continue;
      trees.push({ at: world(mx, my), scale, pine, turn: outer() * Math.PI * 2 });
      placed++;
    }
  }

  const fans: StandingFan[] = [];
  const middle = world(data.map.size / 2, data.map.size / 2);
  for (const [[ax, ay], [bx, by]] of park.fanLines) {
    const length = Math.hypot(bx - ax, by - ay);
    const count = Math.round(length / FAN_SPACING);
    // Fans spread away from the park, outward from the line.
    const alongX = Math.abs(bx - ax) > Math.abs(by - ay);
    const outward = alongX ? Math.sign(ay - data.map.size / 2) : Math.sign(ax - data.map.size / 2);
    for (let k = 0; k < count; k++) {
      const f = (k + random() * FAN_JITTER) / count;
      const back = random() * FAN_DEPTH * outward;
      const mx = ax + (bx - ax) * f + (alongX ? 0 : back);
      const my = ay + (by - ay) * f + (alongX ? back : 0);
      const at = world(mx, my);
      fans.push({ at, facing: Math.atan2(middle.x - at.x, middle.z - at.z) });
    }
  }
  return { fence, trees, fans };
}
