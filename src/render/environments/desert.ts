// Desert Canyon Run's surroundings: a deep blue sky over warm sand, the
// canyon's rock (buttes, mesas, the arch, the tunnel outcrop and the crest
// ridge), the cacti, boulders, riverbed, signs and diner, the grandstand
// and a ring of mesas on the horizon.

import * as THREE from 'three';
import { buildScenery } from '../../sim/scenery';
import { desertLayout } from '../../sim/themes/desertLayout';
import type { Track } from '../../sim/track';
import type { TrackData } from '../../sim/trackData';
import { addCanyonRocks } from '../desert/canyonRocks';
import { addDesertProps } from '../desert/desertProps';
import { flatMaterial } from '../materials';
import { addWoodsProps } from '../scenery/woodsProps';
import { addDesertHorizon } from './horizon';
import { addSunlight } from './lighting';
import { addSky } from './sky';
import { trackSize } from './trackSize';

const HORIZON_COLOR = 0xf6e6c8;
const ZENITH_COLOR = 0x4f9fdc;
/** Fog starts and is complete at these multiples of the track's size. */
const FOG_NEAR_SHARE = 1.3;
const FOG_FAR_SHARE = 6;
/** The sun's shadow covers this share of the track's size either side of the middle, units. */
const SHADOW_SHARE = 0.75;
const GROUND_SIZE = 5000;
const GROUND_SEGMENTS = 64;
/** Far plane: the mesas stand up to about 1220 away, units. */
export const DESERT_CAMERA_FAR = 3200;

export function addDesert(
  scene: THREE.Scene,
  track: Track,
  data: TrackData,
): (time: number) => void {
  const desert = data.scenery.desert;
  if (!desert) throw new Error(`${data.id} has no desert scenery`);
  const size = trackSize(track);
  scene.background = new THREE.Color(HORIZON_COLOR);
  scene.fog = new THREE.Fog(HORIZON_COLOR, size * FOG_NEAR_SHARE, size * FOG_FAR_SHARE);
  addSky(scene, HORIZON_COLOR, ZENITH_COLOR);
  addSunlight(scene, {
    skyColor: 0xf2f6ff,
    groundColor: 0xc48a5a,
    ambientIntensity: 0.75,
    sunColor: 0xfff2dc,
    sunIntensity: 0.95,
    sunPosition: new THREE.Vector3(50, 90, 40).normalize().multiplyScalar(180),
    shadowExtent: Math.max(80, size * SHADOW_SHARE),
    shadowFar: 400,
  });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE, GROUND_SEGMENTS, GROUND_SEGMENTS),
    flatMaterial(data.scenery.ground),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const layout = desertLayout(data, track, desert);
  addCanyonRocks(scene, track, data, desert, layout.buttes);
  addDesertProps(scene, track, data, desert, layout);
  const animate = addWoodsProps(scene, buildScenery(data, track));
  addDesertHorizon(scene);
  return animate;
}
