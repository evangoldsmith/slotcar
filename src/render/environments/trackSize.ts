// How big a track's footprint is, for scaling fog and shadows to it.

import type { Track } from '../../sim/track';

/** Width or depth of the track's footprint, whichever is bigger, units. */
export function trackSize(track: Track): number {
  const xs = track.centerline.map((p) => p.x);
  const zs = track.centerline.map((p) => p.z);
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
}
