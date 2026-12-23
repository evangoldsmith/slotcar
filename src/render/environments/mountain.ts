// Summit's surroundings: a sky dome, sunlight with a shadow wide enough for
// the bigger course, fog scaled to the track, the terrain (green slopes,
// scrub, rock faces and snow), the props the sim placed standing on that
// terrain, and a ring of tall snowy mountains on the horizon.

import * as THREE from 'three';
import { buildScenery } from '../../sim/scenery';
import { createSite } from '../../sim/site';
import type { Track } from '../../sim/track';
import type { TracksideOptions } from '../../sim/trackside';
import type { TrackData } from '../../sim/trackData';
import { groundMaterial, meadow } from '../textures/ground';
import { addCableCar } from '../scenery/cableCar';
import { addGroundCover, ALPINE_COVER } from '../scenery/groundCover';
import { addGuardRails } from '../scenery/guardRails';
import { addTrackLife } from '../scenery/trackLife';
import { addWoodsProps } from '../scenery/woodsProps';
import { addMountainHorizon } from './horizon';
import { addSunlight } from './lighting';
import { addSky } from './sky';
import { addTerrain } from './terrainMesh';
import { trackSize } from './trackSize';

const HORIZON_COLOR = 0xd8f1fb;
/** Fog starts and is complete at these multiples of the track's size. */
const FOG_NEAR_SHARE = 1.3;
const FOG_FAR_SHARE = 6;
/** The sun's shadow covers this share of the track's size either side of the middle. */
const SHADOW_SHARE = 0.75;
/** The sun sits this far along its direction from the middle of the track, units. */
const SUN_DISTANCE = 220;
const SUN_DIRECTION = new THREE.Vector3(50, 90, 40).normalize();
/** A wide plane under everything, just below the outer terrain, size and height in units. */
const UNDER_PLANE_SIZE = 5000;
const UNDER_PLANE_HEIGHT = -0.3;
const COVER_SEED = 67;
const TRACKSIDE: TracksideOptions = {
  seed: 73,
  line: 5.2,
  rows: 3,
  crowdShare: 0.5,
  fences: true,
  tires: true,
  marshals: true,
  lights: true,
  stalls: [
    'screen',
    'chalet',
    'chalet',
    'burgers',
    'drinks',
    'merch',
    'camperRed',
    'tentGreen',
    'picnic',
    'toilets',
    'chalet',
    'tentOrange',
    'camper',
  ],
};
/** Far plane for the mountains: the horizon ring stands about 1200 away, units. */
export const MOUNTAIN_CAMERA_FAR = 3200;

/** Builds the mountain and returns the step that animates its scenery. */
export function addMountain(
  scene: THREE.Scene,
  track: Track,
  data: TrackData,
): (time: number) => void {
  const terrain = data.terrain;
  if (!terrain) throw new Error(`${data.id} has no terrain for a mountain theme`);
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
    sunPosition: SUN_DIRECTION.clone().multiplyScalar(SUN_DISTANCE),
    shadowExtent: size * SHADOW_SHARE,
    shadowFar: SUN_DISTANCE * 2,
  });

  const under = new THREE.Mesh(
    new THREE.PlaneGeometry(UNDER_PLANE_SIZE, UNDER_PLANE_SIZE),
    groundMaterial({ ...meadow(1), mown: undefined }),
  );
  under.rotation.x = -Math.PI / 2;
  under.position.y = UNDER_PLANE_HEIGHT;
  under.receiveShadow = true;
  scene.add(under);
  addTerrain(scene, terrain, track.terrain.height, track.terrain.natural);

  const ground = track.terrain.height;
  const scenery = buildScenery(data, track);
  const site = createSite(track, scenery);
  addGuardRails(scene, track);
  const fans = addTrackLife(scene, track, site, TRACKSIDE);
  const props = addWoodsProps(scene, scenery, ground, { fans });
  addGroundCover(scene, track, site, ALPINE_COVER, COVER_SEED, ground);
  const cableCar = addCableCar(scene, ground, site);
  addMountainHorizon(scene);
  return (time) => {
    props(time);
    cableCar(time);
  };
}
