// A turned rectangle on the ground: the space a building such as a
// grandstand or the pit garage takes up. Used to keep scenery off the road
// and other props out of buildings.

import type { Track } from './track';
import type { Vec2 } from './vec';

export interface Footprint {
  /** The building's anchor point, world. */
  at: Vec2;
  /** Turn about the vertical axis, radians, as three.js rotation.y. */
  turn: number;
  /** Extent around `at` in the building's own axes, units. Local −z faces the track. */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** A world point in the footprint's own axes. */
export function toLocal(footprint: Footprint, point: Vec2): Vec2 {
  const dx = point.x - footprint.at.x;
  const dz = point.z - footprint.at.z;
  const cos = Math.cos(footprint.turn);
  const sin = Math.sin(footprint.turn);
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}

/** Distance from a point to the footprint's edge; 0 inside, units. */
export function distanceToFootprint(footprint: Footprint, point: Vec2): number {
  const local = toLocal(footprint, point);
  const dx = Math.max(footprint.minX - local.x, 0, local.x - footprint.maxX);
  const dz = Math.max(footprint.minZ - local.z, 0, local.z - footprint.maxZ);
  return Math.hypot(dx, dz);
}

/** Shortest distance from the track's centerline to the footprint, units. */
export function footprintClearance(track: Track, footprint: Footprint): number {
  let best = Infinity;
  for (const p of track.centerline) best = Math.min(best, distanceToFootprint(footprint, p));
  return best;
}
