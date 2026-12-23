// Harbor's surroundings: a sky dome, sunlight with a shadow over the whole
// town, the sea, the land as a slab of tiled paving with stone quay sides,
// the pool, the buildings and hotel, the crowds along the barriers,
// the plain city blocks around the map, the harbor's yachts, boats and
// bollards, the props and crowds the sim placed, and low hills on the land
// side of the horizon.

import * as THREE from 'three';
import { buildScenery } from '../../sim/scenery';
import { createSite } from '../../sim/site';
import { onLand, poolFootprint, townBuildings } from '../../sim/town';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import type { TracksideOptions } from '../../sim/trackside';
import { addBuildings } from '../scenery/buildings';
import { createColorBatch } from '../scenery/colorBatch';
import { addHarbor } from '../scenery/harbor';
import { addOutskirts } from '../scenery/outskirts';
import { addTrackLife } from '../scenery/trackLife';
import { createWater, type Water } from '../scenery/water';
import { addWoodsProps } from '../scenery/woodsProps';
import { groundMaterial, pavingTexture } from '../textures/ground';
import { quayTexture } from '../textures/street';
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
/** Paving, painted under the lit scale (see textures/ground.ts); one picture covers this much, units. */
const PAVING = 0x94846a;
const PAVING_TILE = 5.2;
/** One picture of the quay wall covers this much of it, units. */
const QUAY_TILE = { width: 4, height: 1.1 };
/** Crowds keep this far from the quay's edge, units. */
const QUAY_GAP = 0.7;
const POOL_RIM = 0.3;
const TRACKSIDE: TracksideOptions = {
  seed: 79,
  line: 3.55,
  rows: 3,
  crowdShare: 0.6,
  fences: false,
  tires: false,
  marshals: true,
  lights: false,
  stalls: ['iceCream', 'drinks', 'merch', 'tacos', 'picnic'],
};
/** Far plane: the hills stand about 1200 away, units. */
export const CITY_CAMERA_FAR = 3200;

function addLandAndSea(scene: THREE.Scene, data: TrackData): Water | null {
  const town = data.scenery.town;
  if (!town) return null;
  const water = createWater({ color: 0x2b7f98, deep: 0x15587a, tile: 9, glint: 0.24 });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(SEA_SIZE, SEA_SIZE, 20, 20), water.material);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = town.water.level;
  sea.receiveShadow = true;
  scene.add(sea);

  // The shape is drawn in (x, -z) and laid flat, so its extrusion rises to 0.
  const outline = town.land.polygon.map((p) => {
    const w = mapToWorld(data, p);
    return new THREE.Vector2(w.x, -w.z);
  });
  const quay = quayTexture().clone();
  quay.repeat.set(1 / QUAY_TILE.width, 1 / QUAY_TILE.height);
  quay.needsUpdate = true;
  const slab = new THREE.Mesh(
    new THREE.ExtrudeGeometry(new THREE.Shape(outline), {
      depth: LAND_DEPTH,
      bevelEnabled: false,
    }),
    [
      groundMaterial({
        map: pavingTexture(PAVING, 8),
        tile: PAVING_TILE,
        dark: [0.86, 0.87, 0.9],
        light: [1.1, 1.06, 1],
        patch: 46,
        blend: 0.18,
      }),
      new THREE.MeshLambertMaterial({ map: quay }),
    ],
  );
  slab.rotation.x = -Math.PI / 2;
  slab.position.y = -LAND_DEPTH;
  slab.receiveShadow = true;
  scene.add(slab);
  return water;
}

/** The pool: a stone rim, a mosaic edge, moving water, ladders, loungers and parasols. */
function addPool(scene: THREE.Scene, data: TrackData): Water | null {
  const pool = poolFootprint(data);
  if (!pool) return null;
  const width = pool.maxX - pool.minX;
  const depth = pool.maxZ - pool.minZ;
  const { x, z } = pool.at;
  const batch = createColorBatch();
  for (const side of [-1, 1]) {
    batch.box(
      POOL_RIM * 1.6,
      0.16,
      depth + POOL_RIM * 1.6,
      0xc9c2b2,
      x + (side * width) / 2,
      0.08,
      z,
    );
    batch.box(width, 0.16, POOL_RIM * 1.6, 0xc9c2b2, x, 0.08, z + (side * depth) / 2);
    batch.box(0.07, 0.12, depth, 0x2c6f9c, x + side * (width / 2 - POOL_RIM * 0.75), 0.08, z);
    // Ladders with bent rails.
    for (const u of [-0.18, 0.18]) {
      batch.box(
        0.4,
        0.05,
        0.05,
        0xb7bdc6,
        x + side * (width / 2 - 0.1),
        0.52,
        z + side * depth * 0.3 + u,
      );
      batch.box(
        0.05,
        0.5,
        0.05,
        0xb7bdc6,
        x + side * (width / 2 + 0.1),
        0.3,
        z + side * depth * 0.3 + u,
      );
      batch.box(
        0.05,
        0.5,
        0.05,
        0xb7bdc6,
        x + side * (width / 2 - 0.3),
        0.3,
        z + side * depth * 0.3 + u,
      );
    }
    // Loungers with a towel, and a parasol between them.
    for (const end of [-1, 1]) {
      const [lx, lz] = [x + side * (width / 2 - 0.9), z + end * (depth / 2 + 1.1)];
      batch.box(0.6, 0.08, 1.05, 0xc9c5ba, lx, 0.28, lz);
      batch.box(0.6, 0.08, 0.55, 0xc9c5ba, lx, 0.42, lz + end * 0.72);
      batch.box(0.4, 0.03, 0.95, side > 0 ? 0xd9563f : 0x2f7fb8, lx, 0.335, lz);
      for (const [u, v] of [
        [-0.25, -0.45],
        [0.25, -0.45],
        [-0.25, 0.7],
        [0.25, 0.7],
      ]) {
        batch.box(0.05, 0.28, 0.05, 0x8d949e, lx + u, 0.14, lz + v * end);
      }
    }
  }
  for (const end of [-1, 1]) {
    const pz = z + end * (depth / 2 + 1.3);
    batch.box(0.06, 2, 0.06, 0xd8d2c4, x, 1, pz);
    batch.add(
      new THREE.ConeGeometry(1, 0.42, 10),
      end > 0 ? 0xd9563f : 0xe0a92c,
      new THREE.Matrix4().makeTranslation(x, 2, pz),
    );
  }
  // Floats on the water.
  for (const [u, v, color] of [
    [0.2, -0.3, 0xd9563f],
    [-0.22, 0.12, 0xe0c23a],
    [0.1, 0.34, 0xe58bb0],
  ] as const) {
    batch.add(
      new THREE.TorusGeometry(0.27, 0.1, 6, 12),
      color,
      new THREE.Matrix4()
        .makeRotationX(Math.PI / 2)
        .setPosition(x + u * width, 0.15, z + v * depth),
    );
  }
  const mesh = batch.build();
  if (mesh) scene.add(mesh);
  const water = createWater({ color: 0x4fb4c8, deep: 0x3a9cba, tile: 3.2, glint: 0.5 });
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(width - POOL_RIM, depth - POOL_RIM),
    water.material,
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(x, 0.1, z);
  surface.receiveShadow = true;
  scene.add(surface);
  return water;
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
  const waters = [addLandAndSea(scene, data), addPool(scene, data)];

  const scenery = buildScenery(data, track);
  const standRoofs = new Set(
    data.scenery.grandstands.flatMap((stand) => (stand.roof === null ? [] : [stand.roof])),
  );
  const pool = poolFootprint(data);
  const tunnel = data.tunnel;
  const tunnelEnds = tunnel ? [mapToWorld(data, tunnel.from), mapToWorld(data, tunnel.to)] : [];
  const site = createSite(track, scenery, {
    footprints: [...townBuildings(data), ...(pool ? [pool] : [])],
    // Off the quay, or up against the tunnel's walls.
    closed: (x, z) => {
      if (!onLand(data, { x, z }) || !onLand(data, { x: x + QUAY_GAP, z: z + QUAY_GAP }))
        return true;
      if (!tunnel || tunnelEnds.length < 2) return false;
      const [a, b] = tunnelEnds;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const u = ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / length;
      const v = ((x - a.x) * (b.z - a.z) - (z - a.z) * (b.x - a.x)) / length;
      return u > -0.6 && u < length + 0.6 && Math.abs(v) < tunnel.halfWidth + 0.9;
    },
  });
  const harbor = addHarbor(scene, track, data);
  const fans = [
    ...addBuildings(scene, track, data, standRoofs),
    ...harbor.fans,
    ...addTrackLife(scene, track, site, TRACKSIDE),
  ];
  addOutskirts(scene, data);
  const props = addWoodsProps(scene, scenery, track.terrain.height, {
    fans,
    umbrellaColors: data.scenery.town?.awningColors,
  });
  addCityHorizon(scene);
  return (time) => {
    props(time);
    harbor.update(time);
    for (const water of waters) water?.update(time);
  };
}
