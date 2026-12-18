// Theme Park's surroundings: a summer sky over mown grass, the paved plaza
// and midway, the rides (carousel, Ferris wheel, roller coaster, drop
// tower, bumper cars), the fairground fence, the grandstands and lines of
// fans, and woods all round with mountains on the horizon. The rides hold
// still for players who ask for reduced motion.

import * as THREE from 'three';
import { buildScenery } from '../../sim/scenery';
import { fairgroundLayout } from '../../sim/themes/fairgroundLayout';
import type { Track } from '../../sim/track';
import type { TrackData } from '../../sim/trackData';
import { addCarousel } from '../fairground/carousel';
import { addCoaster } from '../fairground/coaster';
import { addMidway } from '../fairground/midway';
import { addParkFence } from '../fairground/parkFence';
import { addDropTower, addFerrisWheel } from '../fairground/tallRides';
import { flatMaterial } from '../materials';
import { addWoodsProps } from '../scenery/woodsProps';
import { addWoodsHorizon } from './horizon';
import { addSunlight } from './lighting';
import { addSky } from './sky';
import { trackSize } from './trackSize';

const HORIZON_COLOR = 0xd8f1fb;
/** Fog starts and is complete at these multiples of the track's size. */
const FOG_NEAR_SHARE = 1.3;
const FOG_FAR_SHARE = 6;
/** The sun's shadow covers this share of the track's size either side of the middle. */
const SHADOW_SHARE = 0.7;
const GROUND_SIZE = 5000;
const GROUND_SEGMENTS = 64;
/** Far plane: the mountains stand about 1200 away, units. */
export const FAIRGROUND_CAMERA_FAR = 3200;

type Animate = (time: number) => void;

export function addFairground(scene: THREE.Scene, track: Track, data: TrackData): Animate {
  const park = data.scenery.fairground;
  if (!park) throw new Error(`${data.id} has no fairground scenery`);
  const size = trackSize(track);
  scene.background = new THREE.Color(HORIZON_COLOR);
  scene.fog = new THREE.Fog(HORIZON_COLOR, size * FOG_NEAR_SHARE, size * FOG_FAR_SHARE);
  addSky(scene, HORIZON_COLOR);
  addSunlight(scene, {
    skyColor: 0xe8f6ff,
    groundColor: 0x6a8f4a,
    ambientIntensity: 0.78,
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

  const layout = fairgroundLayout(data, track, park);
  const scenery = buildScenery(data, track);
  for (const tree of layout.trees) {
    scenery.props.push({
      kind: tree.pine ? 'pine' : 'oak',
      at: tree.at,
      scale: tree.scale,
      turn: tree.turn,
    });
  }
  const fans = layout.fans.map((fan) => ({ x: fan.at.x, y: 0, z: fan.at.z, facing: fan.facing }));
  const animations: Animate[] = [addWoodsProps(scene, scenery, undefined, { fans })];
  const rides: Animate[] = [];
  if (park.carousel) rides.push(addCarousel(scene, data, park.carousel));
  if (park.ferrisWheel) rides.push(addFerrisWheel(scene, data, park.ferrisWheel));
  if (park.coaster) rides.push(addCoaster(scene, track, data, park.coaster));
  if (park.dropTower) rides.push(addDropTower(scene, data, park.dropTower));
  rides.push(addMidway(scene, data, park));
  addParkFence(scene, layout.fence);
  addWoodsHorizon(scene);

  const stillRides = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const ride of rides) ride(0);
  if (!stillRides) animations.push(...rides);
  return (time) => {
    for (const animate of animations) animate(time);
  };
}
