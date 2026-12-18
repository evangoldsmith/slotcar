// Standing crowds that follow the track. A crowd runs along the road between
// two map points, behind a fence that keeps the same distance from the
// centerline as the first point does, on that point's side of the road. Fans
// stand in loose rows behind the fence, each one facing the road. On a street
// circuit the fence line can run along the barrier, with no fence of its own.

import type { Track } from './track';
import type { Vec2 } from './vec';

/** Fence corners are placed every this many centerline samples (about 1 unit). */
const FENCE_SAMPLE_STEP = 5;
/** Fans stand this far apart along the fence, and rows this far apart, units. */
const FAN_SPACING = 0.8;
const FAN_ROW_DEPTH = 0.85;
/** The first row stands this far behind the fence, units. */
const FAN_FIRST_ROW = 0.7;
export const FAN_ROWS = 2;
/** Chance a spot has a fan, and how far each wanders from its spot, units. */
const FAN_FILL_CHANCE = 0.8;
const FAN_JITTER = 0.25;

export interface CrowdFan {
  at: Vec2;
  /** Turn that has the fan face the road, radians (three.js rotation.y). */
  facing: number;
}

export interface CrowdLayout {
  /** The fence's corners, in order. */
  fence: Vec2[];
  /** False when the fans stand behind the track's barrier and no fence is built. */
  fenced: boolean;
  fans: CrowdFan[];
}

function nearestSample(track: Track, point: Vec2): number {
  let best = 0;
  let bestDistance = Infinity;
  track.centerline.forEach((p, i) => {
    const distance = Math.hypot(p.x - point.x, p.z - point.z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  return best;
}

/** Unit normal to the left of the driving direction at a centerline sample. */
function leftNormal(track: Track, index: number): Vec2 {
  const line = track.centerline;
  const n = line.length;
  const ahead = line[(index + 1) % n];
  const behind = line[(index - 1 + n) % n];
  const dx = ahead.x - behind.x;
  const dz = ahead.z - behind.z;
  const length = Math.hypot(dx, dz) || 1;
  return { x: dz / length, z: -dx / length };
}

export function crowdLayout(
  track: Track,
  from: Vec2,
  to: Vec2,
  random: () => number,
  fenced = true,
): CrowdLayout {
  const line = track.centerline;
  const n = line.length;
  const start = nearestSample(track, from);
  const end = nearestSample(track, to);
  // Walk the shorter way round the lap from start to end.
  const forward = (end - start + n) % n;
  const backward = (start - end + n) % n;
  const direction = forward <= backward ? 1 : -1;
  const samples = Math.min(forward, backward);

  const startNormal = leftNormal(track, start);
  const fromOffset = { x: from.x - line[start].x, z: from.z - line[start].z };
  const side = fromOffset.x * startNormal.x + fromOffset.z * startNormal.z >= 0 ? 1 : -1;
  const distance = Math.hypot(fromOffset.x, fromOffset.z);

  // The fence, and the direction away from the road at each corner.
  const fence: Vec2[] = [];
  const away: Vec2[] = [];
  for (let k = 0; k <= samples; k += FENCE_SAMPLE_STEP) {
    const index = (start + direction * k + n) % n;
    const normal = leftNormal(track, index);
    const out = { x: normal.x * side, z: normal.z * side };
    fence.push({ x: line[index].x + out.x * distance, z: line[index].z + out.z * distance });
    away.push(out);
  }

  const fans: CrowdFan[] = [];
  for (let row = 0; row < FAN_ROWS; row++) {
    const depth = FAN_FIRST_ROW + row * FAN_ROW_DEPTH;
    let travelled = (row % 2) * (FAN_SPACING / 2);
    let nextFan = FAN_SPACING / 2;
    for (let i = 1; i < fence.length; i++) {
      const a = fence[i - 1];
      const b = fence[i];
      const segment = Math.hypot(b.x - a.x, b.z - a.z);
      while (nextFan <= travelled + segment) {
        const share = (nextFan - travelled) / segment;
        nextFan += FAN_SPACING;
        if (random() >= FAN_FILL_CHANCE) continue;
        const out = away[i];
        const along = share + ((random() - 0.5) * FAN_JITTER) / segment;
        const back = depth + (random() - 0.5) * FAN_JITTER;
        fans.push({
          at: {
            x: a.x + (b.x - a.x) * along + out.x * back,
            z: a.z + (b.z - a.z) * along + out.z * back,
          },
          facing: Math.atan2(out.x, out.z),
        });
      }
      travelled += segment;
    }
  }
  return { fence, fenced, fans };
}

/** Shortest distance from a point to a crowd's fence, units. */
export function distanceToFence(crowd: CrowdLayout, point: Vec2): number {
  let best = Infinity;
  for (const corner of crowd.fence) {
    best = Math.min(best, Math.hypot(corner.x - point.x, corner.z - point.z));
  }
  return best;
}
