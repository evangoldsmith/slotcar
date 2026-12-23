// Desert Canyon Run's surroundings: a deep blue sky over warm sand, the
// canyon's rock (buttes, mesas, the arch, the tunnel outcrop and the crest
// ridge), the cacti, boulders, riverbed, signs and diner, the grandstand
// and a ring of mesas on the horizon.

import * as THREE from 'three';
import { buildScenery } from '../../sim/scenery';
import { inSampleRange, nearestSample, roadTunnelRange } from '../../sim/pathTrack';
import { createSite, type Circle } from '../../sim/site';
import type { DesertScenery } from '../../sim/themes/desertData';
import { desertLayout, type DesertLayout } from '../../sim/themes/desertLayout';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import type { TracksideOptions } from '../../sim/trackside';
import { addCanyonRocks } from '../desert/canyonRocks';
import { addDesertProps, addDesertScatter } from '../desert/desertProps';
import { groundPlane, sandTexture, type GroundLook } from '../textures/ground';
import { addGroundCover, DESERT_COVER } from '../scenery/groundCover';
import { addTrackLife } from '../scenery/trackLife';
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

/** Warm rippled sand with paler and redder drifts. */
const sands = (): GroundLook => ({
  map: sandTexture(0xb5905f),
  tile: 9,
  dark: [0.94, 0.86, 0.78],
  light: [1.1, 1.08, 1.04],
  patch: 80,
});

const COVER_SEED = 83;
const TRACKSIDE: TracksideOptions = {
  seed: 89,
  line: 5.35,
  rows: 3,
  crowdShare: 0.58,
  fences: true,
  tires: true,
  marshals: true,
  lights: true,
  stalls: [
    'screen',
    'tacos',
    'camperRed',
    'drinks',
    'camper',
    'burgers',
    'tentOrange',
    'merch',
    'camperRed',
    'picnic',
    'toilets',
    'tentGreen',
    'iceCream',
    'camper',
    'picnic',
  ],
};

/** Where rock, plants and the diner leave no room for people. */
function rockyGround(
  track: Track,
  data: TrackData,
  desert: DesertScenery,
  layout: DesertLayout,
): Circle[] {
  const circles: Circle[] = [];
  for (const b of layout.buttes)
    circles.push({ at: b.at, radius: Math.max(b.radiusX, b.radiusZ) * 1.12 + 0.4 });
  for (const c of layout.cacti) circles.push({ at: c.at, radius: 0.7 * c.scale });
  for (const b of layout.boulders) circles.push({ at: b.at, radius: b.radius * 1.3 });
  for (const at of layout.tumbleweeds) circles.push({ at, radius: 0.55 });
  if (desert.arch) {
    const at = mapToWorld(data, desert.arch.at);
    const near = track.centerline[nearestSample(track.centerline, at)];
    circles.push({ at: near, radius: (desert.arch.span / 2) * data.map.scale + 6 });
  }
  if (desert.diner) {
    const at = mapToWorld(data, desert.diner.center);
    const [w, d] = desert.diner.size.map((v) => v * data.map.scale);
    for (let x = -w / 2 - 5; x <= w / 2 + 2; x += 1.5) {
      for (let z = -d / 2 - 0.5; z <= d / 2 + 0.5; z += 1.5) {
        circles.push({ at: { x: at.x + x, z: at.z + z }, radius: 1.2 });
      }
    }
  }
  // Beside the tunnel's outcrop and the rock ridges the road climbs over.
  const tunnel = roadTunnelRange(data, track.centerline);
  track.centerline.forEach((p, i) => {
    if (i % 6 !== 0) return;
    if (tunnel && inSampleRange(i, tunnel)) circles.push({ at: p, radius: data.width / 2 + 9.5 });
  });
  for (const crest of data.crests) {
    if (!crest.rock) continue;
    circles.push({ at: mapToWorld(data, crest.at), radius: crest.length * data.map.scale + 3 });
  }
  return circles;
}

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
  scene.add(groundPlane(sands(), GROUND_SIZE, GROUND_SEGMENTS));

  const layout = desertLayout(data, track, desert);
  addCanyonRocks(scene, track, data, desert, layout.buttes);
  const things = addDesertProps(scene, track, data, desert, layout);
  const scenery = buildScenery(data, track);
  const site = createSite(track, scenery, { circles: rockyGround(track, data, desert, layout) });
  const fans = addTrackLife(scene, track, site, TRACKSIDE);
  const props = addWoodsProps(scene, scenery, track.terrain.height, { fans });
  addDesertScatter(scene, data, site);
  addGroundCover(scene, track, site, DESERT_COVER, COVER_SEED, track.terrain.height);
  addDesertHorizon(scene, desert);
  return (time) => {
    things(time);
    props(time);
  };
}
