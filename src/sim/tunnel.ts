// Whether a car, or a point along a lane, is under a tunnel's roof. The
// renderer dims cars and the sound echoes the motor there; the race itself
// never changes in a tunnel.

import type { CarState } from './car';
import { sampleLane, type Lane } from './lane';
import type { Track } from './track';

/** True if the lane at `distance` runs under the tunnel. */
export function inTunnelAt(track: Track, lane: Lane, distance: number): boolean {
  return track.inTunnel[sampleLane(lane, distance).index] ?? false;
}

/** True if the car is in the tunnel (a tumbling car counts where it left its slot). */
export function carInTunnel(track: Track, car: CarState): boolean {
  const lane = track.lanes[car.laneIndex];
  if (!lane) return false;
  return inTunnelAt(track, lane, car.mode === 'tumbling' ? car.respawnDistance : car.distance);
}
