// Pinewood's surroundings: a sky dome over a wide meadow, soft sunlight, fog
// scaled to the track, the lake with its pale shore, the props the sim placed
// and mountains on the horizon.

import * as THREE from 'three';
import { buildScenery, type Lake } from '../../sim/scenery';
import type { Track } from '../../sim/track';
import type { TrackData } from '../../sim/trackData';
import { flatMaterial } from '../materials';
import { addWoodsProps } from '../scenery/woodsProps';
import { addWoodsHorizon } from './horizon';
import { addSunlight } from './lighting';
import { addSky } from './sky';

const HORIZON_COLOR = 0xd8f1fb;
/** Fog starts and is complete at these multiples of the track's size. */
const FOG_NEAR_SHARE = 1.3;
const FOG_FAR_SHARE = 6;
const GROUND_SIZE = 5000;
const LAKE_COLOR = 0x6cc3e0;
const SHORE_COLOR = 0xe9f6fb;
/** The shore ring is this much wider than the water. */
const SHORE_SCALE = 1.06;
/** Water and shore sit just above the grass so they never flicker, units. */
const LAKE_LIFT = 0.015;
const SHORE_LIFT = 0.02;
/** Draws water and shore in front of the grass even from far away, where the small lift is lost. */
const ABOVE_GRASS = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 };
/** Far plane for the woods: the mountains stand about 1200 away, units. */
export const WOODS_CAMERA_FAR = 3200;

/** Width or depth of the track's footprint, whichever is bigger, units. */
function trackSize(track: Track): number {
  const xs = track.centerline.map((p) => p.x);
  const zs = track.centerline.map((p) => p.z);
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
}

function addLake(scene: THREE.Scene, lake: Lake): void {
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1, 40),
    new THREE.MeshLambertMaterial({ color: LAKE_COLOR, ...ABOVE_GRASS }),
  );
  const shore = new THREE.Mesh(
    new THREE.RingGeometry(1, SHORE_SCALE, 40),
    flatMaterial(SHORE_COLOR, ABOVE_GRASS),
  );
  for (const [mesh, lift] of [
    [water, LAKE_LIFT],
    [shore, SHORE_LIFT],
  ] as const) {
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(lake.radiusX, lake.radiusZ, 1);
    mesh.position.set(lake.center.x, lift, lake.center.z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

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

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE),
    flatMaterial(data.scenery.ground),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const scenery = buildScenery(data, track);
  if (scenery.lake) addLake(scene, scenery.lake);
  const animate = addWoodsProps(scene, scenery);
  addWoodsHorizon(scene);
  return animate;
}
