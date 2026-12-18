// Turns the Living Room's map rectangles and points into world positions,
// so each piece of furniture can be built around its own center.

import type { MapPoint } from '../../sim/path';
import type { Rect } from '../../sim/themes/jsonReader';
import { mapToWorld, type TrackData } from '../../sim/trackData';

export interface WorldRect {
  /** Center, units. */
  x: number;
  z: number;
  /** Size along x and along z, units. */
  width: number;
  depth: number;
}

export function worldRect(data: TrackData, [x, y, w, h]: Rect): WorldRect {
  const from = mapToWorld(data, [x, y]);
  const to = mapToWorld(data, [x + w, y + h]);
  return {
    x: (from.x + to.x) / 2,
    z: (from.z + to.z) / 2,
    width: to.x - from.x,
    depth: to.z - from.z,
  };
}

export function worldPoint(data: TrackData, point: MapPoint): { x: number; z: number } {
  return mapToWorld(data, point);
}

/** Half the room's width: the walls stand just outside this, units. */
export function roomHalfSize(data: TrackData): number {
  return (data.map.size * data.map.scale) / 2;
}
