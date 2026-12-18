// Barriers along a street circuit's edges, as a tumbling car meets them: once
// the car is farther from the centerline than the barrier line and still
// moving outward, it bounces back in at a fraction of its outward speed and
// loses half its spin. The overpass has parapets on the same line, so cars
// never fly far on such a track. See docs/handoff-harbor.md.

import type { CarState } from './car';
import type { Lane } from './lane';
import type { Track } from './track';
import { BARRIER_BOUNCE_KEEP, BARRIER_SEARCH_DISTANCE, BARRIER_SPIN_KEEP } from './tuning';

export interface BarrierLine {
  /** The track's centerline, as a lane (same samples as the racing lanes). */
  readonly centerline: Lane;
  /** Distance of the barriers from the centerline, units. */
  readonly offset: number;
}

/** The track's barrier line, or null when it has no barriers. */
export function barrierLine(track: Track): BarrierLine | null {
  const barriers = track.definition.kind === 'path' ? track.definition.data.barriers : null;
  return barriers ? { centerline: track.centerLane, offset: barriers.offset } : null;
}

/**
 * The centerline sample nearest the car, looking only along the stretch of
 * road it came off (so the other road at the crossover never counts).
 */
function nearestSample(car: CarState, lane: Lane, centerline: Lane): number {
  const n = centerline.count;
  const start = Math.floor((car.respawnDistance / lane.length) * n) % n;
  const reach = Math.ceil((BARRIER_SEARCH_DISTANCE / centerline.length) * n);
  let best = start;
  let bestDistance = Infinity;
  for (let k = -reach; k <= reach; k++) {
    const i = (((start + k) % n) + n) % n;
    const p = centerline.points[i];
    const d = (p.x - car.position.x) ** 2 + (p.z - car.position.z) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  }
  return best;
}

/**
 * Keeps a tumbling car inside the barrier line: past it and moving outward,
 * its outward velocity is reflected at BARRIER_BOUNCE_KEEP and its spin
 * damped; past it at all, it is put back on the line. Returns true on a hit.
 */
export function bounceOffBarrier(car: CarState, lane: Lane, barrier: BarrierLine): boolean {
  const { centerline, offset } = barrier;
  const i = nearestSample(car, lane, centerline);
  const p = centerline.points[i];
  // Unit normal of the centerline (see loopNormals): heading h faces (sin h, cos h).
  const heading = centerline.heading[i];
  const normalX = Math.cos(heading);
  const normalZ = -Math.sin(heading);
  const lateral = (car.position.x - p.x) * normalX + (car.position.z - p.z) * normalZ;
  if (Math.abs(lateral) <= offset) return false;

  const side = Math.sign(lateral);
  const outX = normalX * side;
  const outZ = normalZ * side;
  car.position.x -= outX * (Math.abs(lateral) - offset);
  car.position.z -= outZ * (Math.abs(lateral) - offset);
  const outward = car.velocity.x * outX + car.velocity.z * outZ;
  if (outward <= 0) return false;
  car.velocity.x -= outX * outward * (1 + BARRIER_BOUNCE_KEEP);
  car.velocity.z -= outZ * outward * (1 + BARRIER_BOUNCE_KEEP);
  car.spin.x *= BARRIER_SPIN_KEEP;
  car.spin.y *= BARRIER_SPIN_KEEP;
  car.spin.z *= BARRIER_SPIN_KEEP;
  return true;
}
