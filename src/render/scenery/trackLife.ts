// The life beside a track: finds the free ground, fills it with crowds,
// boards, tire walls and stalls (sim/trackside.ts), draws all but the people,
// and hands back where the people stand so they join the track's other fans.

import type * as THREE from 'three';
import type { Site } from '../../sim/site';
import type { Track } from '../../sim/track';
import { tracksideLayout, type TracksideOptions } from '../../sim/trackside';
import type { FanSpot } from './fans';
import { addTrackKit, type TrackKitOptions } from './trackKit';

export function addTrackLife(
  scene: THREE.Scene,
  track: Track,
  site: Site,
  options: TracksideOptions,
  kit: TrackKitOptions = {},
): FanSpot[] {
  const layout = tracksideLayout(track, site, options);
  const ground = track.terrain.height;
  addTrackKit(scene, layout, ground, kit);
  return layout.fans.map(({ at, facing }) => ({
    x: at.x,
    y: ground(at.x, at.z),
    z: at.z,
    facing,
  }));
}
