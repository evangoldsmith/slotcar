// Pinewood's surroundings: a sky dome over a wide meadow, soft sunlight, fog
// scaled to the track, the lake with its pale shore, the props the sim placed
// and mountains on the horizon.

import * as THREE from 'three';
import { buildScenery } from '../../sim/scenery';
import { createSite } from '../../sim/site';
import type { Track } from '../../sim/track';
import type { TracksideOptions } from '../../sim/trackside';
import type { TrackData } from '../../sim/trackData';
import { groundPlane, meadow } from '../textures/ground';
import { addGroundCover, WOODLAND_COVER } from '../scenery/groundCover';
import { addHotAirBalloons } from '../scenery/hotAirBalloons';
import { addTrackLife } from '../scenery/trackLife';
import { addWoodsProps } from '../scenery/woodsProps';
import { addWoodsHorizon } from './horizon';
import { addSunlight } from './lighting';
import { addSky } from './sky';
import { trackSize } from './trackSize';

const HORIZON_COLOR = 0xd8f1fb;
/** Fog starts and is complete at these multiples of the track's size. */
const FOG_NEAR_SHARE = 1.3;
const FOG_FAR_SHARE = 6;
const GROUND_SIZE = 5000;
/**
 * The ground is split into this many squares a side: one huge quad loses depth
 * precision near the camera and the grass can show through the road and lake.
 */
const GROUND_SEGMENTS = 64;
/** Mown stripes reach this share of the track's size from the middle. */
const MOWN_SHARE = 0.72;
const COVER_SEED = 61;
const BALLOON_SEED = 113;
/** Hot-air balloons float between these distances from the middle, units. */
const BALLOONS = [110, 210] as const;
const TRACKSIDE: TracksideOptions = {
  seed: 71,
  line: 5.35,
  rows: 3,
  crowdShare: 0.52,
  fences: true,
  tires: true,
  marshals: true,
  lights: true,
  stalls: [
    'screen',
    'burgers',
    'iceCream',
    'merch',
    'picnic',
    'toilets',
    'camperRed',
    'drinks',
    'tentGreen',
    'tentOrange',
    'camper',
    'picnic',
    'gazebo',
    'screen',
  ],
};
/** Far plane for the woods: the mountains stand about 1200 away, units. */
export const WOODS_CAMERA_FAR = 3200;

/** Builds the woods and returns the step that animates them (seconds since built). */
export function addWoods(
  scene: THREE.Scene,
  track: Track,
  data: TrackData,
): (time: number) => void {
  const size = trackSize(track);
  scene.background = new THREE.Color(HORIZON_COLOR);
  scene.fog = new THREE.Fog(HORIZON_COLOR, size * FOG_NEAR_SHARE, size * FOG_FAR_SHARE);
  addSky(scene, HORIZON_COLOR);
  addSunlight(scene, {
    skyColor: 0xe8f6ff,
    groundColor: 0x6a8f4a,
    ambientIntensity: 0.75,
    sunColor: 0xfff2dc,
    sunIntensity: 0.95,
    sunPosition: new THREE.Vector3(50, 90, 40),
  });

  scene.add(groundPlane(meadow(size * MOWN_SHARE), GROUND_SIZE, GROUND_SEGMENTS));

  const scenery = buildScenery(data, track);
  const site = createSite(track, scenery);
  const fans = addTrackLife(scene, track, site, TRACKSIDE);
  const animate = addWoodsProps(scene, scenery, undefined, { fans });
  addGroundCover(scene, track, site, WOODLAND_COVER, COVER_SEED);
  addWoodsHorizon(scene);
  const balloons = addHotAirBalloons(scene, 4, BALLOONS, BALLOON_SEED);
  return (time) => {
    animate(time);
    balloons(time);
  };
}
