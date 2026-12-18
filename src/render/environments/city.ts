// Harbor's surroundings: a sky dome, sunlight with a shadow over the whole
// town, the sea, the land as a slab of tiled paving with stone quay sides,
// the pool (white rim, blue water, sun loungers), the buildings and hotel,
// the plain city blocks around the map, the harbor's yachts, boats and
// bollards, the props and crowds the sim placed, and low hills on the land
// side of the horizon.

import * as THREE from 'three';
import { buildScenery } from '../../sim/scenery';
import { poolFootprint } from '../../sim/town';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import { flatMaterial } from '../materials';
import { addBuildings } from '../scenery/buildings';
import { createColorBatch } from '../scenery/colorBatch';
import { addHarbor } from '../scenery/harbor';
import { addOutskirts } from '../scenery/outskirts';
import { addWoodsProps } from '../scenery/woodsProps';
import { addCityHorizon } from './horizon';
import { addSunlight } from './lighting';
import { addSky } from './sky';
import { trackSize } from './trackSize';

const HORIZON_COLOR = 0xd8f1fb;
/** Fog starts and is complete at these multiples of the track's size. */
const FOG_NEAR_SHARE = 1.5;
const FOG_FAR_SHARE = 7;
/** The sun's shadow covers this share of the track's size either side of the middle. */
const SHADOW_SHARE = 0.75;
const SUN_DISTANCE = 180;
const SUN_DIRECTION = new THREE.Vector3(50, 90, 40).normalize();
const SEA_SIZE = 5000;
/** The land slab's depth below the paving, units. */
const LAND_DEPTH = 1;
/** Paving: tiles per texture side, and one texture every this many units. */
const PAVING_TILES = 4;
const PAVING_REPEAT = 4;
const PAVING_JOINT = '#cdbb98';
const POOL_RIM_COLOR = 0xffffff;
const POOL_WATER_COLOR = 0x6cc3e0;
const POOL_RIM = 0.3;
const LOUNGER_COLOR = 0xf4f4f4;
/** Far plane: the hills stand about 1200 away, units. */
export const CITY_CAMERA_FAR = 3200;

/** Square stone tiles in warm shades with pale joints. */
function pavingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const x = canvas.getContext('2d');
  if (!x) throw new Error('2D canvas is not available');
  const tile = canvas.width / PAVING_TILES;
  for (let a = 0; a < PAVING_TILES; a++) {
    for (let b = 0; b < PAVING_TILES; b++) {
      const v = 228 + ((a * 7 + b * 13) % 5) * 3;
      x.fillStyle = `rgb(${v},${v - 10},${v - 30})`;
      x.fillRect(a * tile, b * tile, tile, tile);
    }
  }
  x.strokeStyle = PAVING_JOINT;
  x.lineWidth = 2;
  for (let k = 0; k <= PAVING_TILES; k++) {
    x.beginPath();
    x.moveTo(k * tile, 0);
    x.lineTo(k * tile, canvas.height);
    x.moveTo(0, k * tile);
    x.lineTo(canvas.width, k * tile);
    x.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / PAVING_REPEAT, 1 / PAVING_REPEAT);
  texture.anisotropy = 4;
  return texture;
}

function addLandAndSea(scene: THREE.Scene, data: TrackData): void {
  const town = data.scenery.town;
  if (!town) return;
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(SEA_SIZE, SEA_SIZE),
    flatMaterial(town.water.color),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = town.water.level;
  sea.receiveShadow = true;
  scene.add(sea);

  // The shape is drawn in (x, -z) and laid flat, so its extrusion rises to 0.
  const outline = town.land.polygon.map((p) => {
    const w = mapToWorld(data, p);
    return new THREE.Vector2(w.x, -w.z);
  });
  const slab = new THREE.Mesh(
    new THREE.ExtrudeGeometry(new THREE.Shape(outline), {
      depth: LAND_DEPTH,
      bevelEnabled: false,
    }),
    [new THREE.MeshLambertMaterial({ map: pavingTexture() }), flatMaterial(town.land.quay)],
  );
  slab.rotation.x = -Math.PI / 2;
  slab.position.y = -LAND_DEPTH;
  slab.receiveShadow = true;
  scene.add(slab);
}

function addPool(scene: THREE.Scene, data: TrackData): void {
  const pool = poolFootprint(data);
  if (!pool) return;
  const width = pool.maxX - pool.minX;
  const depth = pool.maxZ - pool.minZ;
  const batch = createColorBatch();
  batch.box(width, 0.1, depth, POOL_RIM_COLOR, pool.at.x, 0.05, pool.at.z);
  batch.box(
    width - POOL_RIM * 2,
    0.12,
    depth - POOL_RIM * 2,
    POOL_WATER_COLOR,
    pool.at.x,
    0.07,
    pool.at.z,
  );
  // Sun loungers on the rim's far end.
  for (const side of [-1, 1]) {
    batch.box(
      0.55,
      0.12,
      1.5,
      LOUNGER_COLOR,
      pool.at.x + side * (width / 2 - 0.9),
      0.25,
      pool.at.z + depth / 2 + 1.0,
    );
  }
  const mesh = batch.build();
  if (mesh) scene.add(mesh);
}

/** Builds the town and returns the step that animates its fans and flags. */
export function addCity(scene: THREE.Scene, track: Track, data: TrackData): (time: number) => void {
  const size = trackSize(track);
  scene.background = new THREE.Color(HORIZON_COLOR);
  scene.fog = new THREE.Fog(HORIZON_COLOR, size * FOG_NEAR_SHARE, size * FOG_FAR_SHARE);
  addSky(scene, HORIZON_COLOR);
  addSunlight(scene, {
    skyColor: 0xe8f6ff,
    groundColor: 0xcdbb98,
    ambientIntensity: 0.78,
    sunColor: 0xfff2dc,
    sunIntensity: 0.9,
    sunPosition: SUN_DIRECTION.clone().multiplyScalar(SUN_DISTANCE),
    shadowExtent: size * SHADOW_SHARE,
    shadowFar: SUN_DISTANCE * 2,
  });
  addLandAndSea(scene, data);
  addPool(scene, data);

  const scenery = buildScenery(data, track);
  const standRoofs = new Set(
    data.scenery.grandstands.flatMap((stand) => (stand.roof === null ? [] : [stand.roof])),
  );
  const fans = [...addBuildings(scene, track, data, standRoofs), ...addHarbor(scene, track, data)];
  addOutskirts(scene, data);
  const animate = addWoodsProps(scene, scenery, track.terrain.height, {
    fans,
    umbrellaColors: data.scenery.town?.awningColors,
  });
  addCityHorizon(scene);
  return animate;
}
