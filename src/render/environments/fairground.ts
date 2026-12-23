// Theme Park's surroundings: a summer sky over mown grass, the paved plaza
// and midway, the rides (carousel, Ferris wheel, roller coaster, drop
// tower, bumper cars), the fairground fence, the grandstands and lines of
// fans, and woods all round with mountains on the horizon. The rides hold
// still for players who ask for reduced motion.

import * as THREE from 'three';
import { buildScenery } from '../../sim/scenery';
import type { Footprint } from '../../sim/footprint';
import { parsePath, type MapPoint } from '../../sim/path';
import { createSite, type Circle, type SiteOptions } from '../../sim/site';
import type { FairgroundScenery } from '../../sim/themes/fairgroundData';
import { fairgroundLayout, type FairgroundLayout } from '../../sim/themes/fairgroundLayout';
import { rectFootprint } from '../../sim/town';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import type { TracksideOptions } from '../../sim/trackside';
import type { Vec2 } from '../../sim/vec';
import { addCarousel } from '../fairground/carousel';
import { addCoaster } from '../fairground/coaster';
import { addParkExtras } from '../fairground/extras';
import { addMidway } from '../fairground/midway';
import { addParkFence } from '../fairground/parkFence';
import { addDropTower, addFerrisWheel } from '../fairground/tallRides';
import { groundPlane, meadow } from '../textures/ground';
import { addGroundCover, PARK_COVER } from '../scenery/groundCover';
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
/** The sun's shadow covers this share of the track's size either side of the middle. */
const SHADOW_SHARE = 0.7;
const GROUND_SIZE = 5000;
const GROUND_SEGMENTS = 64;
/** Mown stripes reach this share of the track's size from the middle. */
const MOWN_SHARE = 0.75;
/** Far plane: the mountains stand about 1200 away, units. */
export const FAIRGROUND_CAMERA_FAR = 3200;

type Animate = (time: number) => void;

const COVER_SEED = 103;
const BALLOON_SEED = 107;
/** Hot-air balloons float between these distances from the middle, units. */
const BALLOONS = [95, 190] as const;
const TRACKSIDE: TracksideOptions = {
  seed: 109,
  line: 5.35,
  rows: 3,
  crowdShare: 0.55,
  fences: true,
  tires: true,
  marshals: true,
  lights: false,
  stalls: [
    'iceCream',
    'burgers',
    'drinks',
    'merch',
    'tacos',
    'picnic',
    'screen',
    'drinks',
    'picnic',
    'toilets',
  ],
};
/** Room round the rides beyond their own size, units. */
const CAROUSEL_ROOM = 3;
const WHEEL_ROOM = { x: 3.2, z: 8.6 };
const TOWER_ROOM = 6.5;
const STAND_ROOM = 3.6;
const GATE_ROOM = { x: 13.5, z: 2.4 };

/** What stands in the park already, for finding room between it. */
function parkGround(
  data: TrackData,
  park: FairgroundScenery,
  layout: FairgroundLayout,
): SiteOptions {
  const world = (p: MapPoint) => mapToWorld(data, p);
  const circles: Circle[] = [];
  const footprints: Footprint[] = [];
  const box = (at: Vec2, x: number, z: number) =>
    footprints.push({ at, turn: 0, minX: -x, maxX: x, minZ: -z, maxZ: z });
  if (park.carousel)
    circles.push({ at: world(park.carousel.center), radius: park.carousel.radius + CAROUSEL_ROOM });
  if (park.plaza)
    circles.push({
      at: world(park.plaza.center),
      radius: park.plaza.radius * data.map.scale + 0.3,
    });
  if (park.ferrisWheel) box(world(park.ferrisWheel.center), WHEEL_ROOM.x, WHEEL_ROOM.z);
  if (park.dropTower) circles.push({ at: world(park.dropTower.center), radius: TOWER_ROOM });
  if (park.bumperCars) footprints.push(rectFootprint(data, park.bumperCars.rect));
  if (park.entrance) box(world(park.entrance.at), GATE_ROOM.x, GATE_ROOM.z);
  if (park.balloons) circles.push({ at: world(park.balloons.at), radius: 2 });
  for (const stand of park.foodStands) circles.push({ at: world(stand.at), radius: STAND_ROOM });
  for (const lamp of park.lamps) circles.push({ at: world(lamp), radius: 0.6 });
  for (const bench of park.benches) circles.push({ at: world(bench.at), radius: 1.7 });
  for (const post of layout.fence) circles.push({ at: post.at, radius: 1 });
  for (const fan of layout.fans) circles.push({ at: fan.at, radius: 0.5 });
  if (park.coaster) {
    // Its supports stand along the loop.
    for (const p of parsePath(park.coaster.path)) circles.push({ at: world(p), radius: 0.9 });
  }
  for (const [from, to] of park.paths) {
    const [a, b] = [world(from), world(to)];
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      circles.push({ at: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, radius: 1.8 });
    }
  }
  return { circles, footprints };
}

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
  scene.add(groundPlane(meadow(size * MOWN_SHARE), GROUND_SIZE, GROUND_SEGMENTS));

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
  const site = createSite(track, scenery, parkGround(data, park, layout));
  const rides: Animate[] = addParkExtras(scene, data, park, site, fans);
  fans.push(...addTrackLife(scene, track, site, TRACKSIDE));
  addGroundCover(scene, track, site, PARK_COVER, COVER_SEED, track.terrain.height);
  const animations: Animate[] = [
    addWoodsProps(scene, scenery, undefined, { fans }),
    addHotAirBalloons(scene, 5, BALLOONS, BALLOON_SEED),
  ];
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
