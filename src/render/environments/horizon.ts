// The far horizon: a ring of blue-grey mountains (the tall ones snow-capped)
// and, around the woods, low green hills closer in. Around a mountain track
// the ring is taller, almost all snow-capped, with no hills. Behind the town
// there are only low green-blue hills, on the land side. Not fogged, so they
// read as distant shapes rather than vanishing. Around the desert, a ring of
// flat-topped mesas.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { flatMaterial } from '../materials';

const HORIZON_SEED = 11;

const MOUNTAIN_COUNT = 28;
const MOUNTAIN_COLOR = 0x8eabc6;
const SNOW_COLOR = 0xf1f6fa;
const MOUNTAIN_MIN_DISTANCE = 950;
const MOUNTAIN_DISTANCE_RANGE = 280;
const MOUNTAIN_MIN_HEIGHT = 170;
const MOUNTAIN_HEIGHT_RANGE = 200;
const MOUNTAIN_MIN_RADIUS = 140;
const MOUNTAIN_RADIUS_RANGE = 170;
/** Mountains are sunk this far so their bases hide below the horizon, units. */
const MOUNTAIN_SINK = 20;
/** Mountains taller than this get a snow cap, units. */
const SNOW_MIN_HEIGHT = 230;
/** The cap is this share of the mountain's size. */
const SNOW_SHARE = 0.3;

/** The mountain horizon: taller peaks (up to about 490), snow above a lower line. */
const ALPINE = {
  count: 34,
  minHeight: 260,
  heightRange: 230,
  minRadius: 150,
  radiusRange: 190,
  snowMinHeight: 290,
  snowShare: 0.36,
  color: 0xb4c6d8,
  angleFrom: 0,
  angleRange: Math.PI * 2,
};

/**
 * The street circuit's horizon: low green-blue hills on the land side only
 * (west and north, angles 0.8π to 1.7π), open sea elsewhere.
 */
const CITY_HILLS: Range = {
  count: 22,
  minHeight: 80,
  heightRange: 110,
  minRadius: 140,
  radiusRange: 170,
  snowMinHeight: Infinity,
  snowShare: 0,
  color: 0x8fb5a2,
  angleFrom: Math.PI * 0.8,
  angleRange: Math.PI * 0.9,
};

const HILL_COUNT = 24;
const HILL_COLOR = 0x7cbf66;
const HILL_MIN_DISTANCE = 250;
const HILL_DISTANCE_RANGE = 230;
const HILL_MIN_SIZE = 40;
const HILL_SIZE_RANGE = 60;

interface Range {
  count: number;
  minHeight: number;
  heightRange: number;
  minRadius: number;
  radiusRange: number;
  snowMinHeight: number;
  snowShare: number;
  color: number;
  /** Mountains stand between these angles around the track, radians (x = cos, z = sin). */
  angleFrom: number;
  angleRange: number;
}

const WOODS: Range = {
  count: MOUNTAIN_COUNT,
  minHeight: MOUNTAIN_MIN_HEIGHT,
  heightRange: MOUNTAIN_HEIGHT_RANGE,
  minRadius: MOUNTAIN_MIN_RADIUS,
  radiusRange: MOUNTAIN_RADIUS_RANGE,
  snowMinHeight: SNOW_MIN_HEIGHT,
  snowShare: SNOW_SHARE,
  color: MOUNTAIN_COLOR,
  angleFrom: 0,
  angleRange: Math.PI * 2,
};

function addMountainRing(scene: THREE.Scene, range: Range, random: () => number): void {
  const rock = flatMaterial(range.color, { fog: false });
  const snow = flatMaterial(SNOW_COLOR, { fog: false });
  for (let i = 0; i < range.count; i++) {
    const angle = range.angleFrom + random() * range.angleRange;
    const distance = MOUNTAIN_MIN_DISTANCE + random() * MOUNTAIN_DISTANCE_RANGE;
    const height = range.minHeight + random() * range.heightRange;
    const radius = range.minRadius + random() * range.radiusRange;
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), rock);
    mountain.position.set(
      Math.cos(angle) * distance,
      height / 2 - MOUNTAIN_SINK,
      Math.sin(angle) * distance,
    );
    mountain.rotation.y = random();
    scene.add(mountain);
    if (height > range.snowMinHeight) {
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(radius * range.snowShare, height * range.snowShare, 6),
        snow,
      );
      const peak = height - MOUNTAIN_SINK;
      cap.position.set(
        mountain.position.x,
        peak - (height * range.snowShare) / 2 + 0.5,
        mountain.position.z,
      );
      cap.rotation.y = mountain.rotation.y;
      scene.add(cap);
    }
  }
}

/** The tall, snowy ring around a mountain track. */
export function addMountainHorizon(scene: THREE.Scene): void {
  addMountainRing(scene, ALPINE, createRng(HORIZON_SEED));
}

/** Low hills behind the town, none over the sea. */
export function addCityHorizon(scene: THREE.Scene): void {
  addMountainRing(scene, CITY_HILLS, createRng(HORIZON_SEED));
}

/** The desert's horizon: flat-topped mesas, 7-sided and tapered, in three rock colors. */
const DESERT_MESAS = {
  count: 34,
  colors: [0xd9946a, 0xc98261, 0xe3a77a],
  minDistance: 900,
  distanceRange: 320,
  minHeight: 60,
  heightRange: 150,
  minWidth: 90,
  widthRange: 220,
  /** The top is this share of the base's width. */
  taper: 0.72,
  sink: 10,
};

export function addDesertHorizon(scene: THREE.Scene): void {
  const random = createRng(HORIZON_SEED);
  const m = DESERT_MESAS;
  const materials = m.colors.map((c) => flatMaterial(c, { fog: false }));
  for (let i = 0; i < m.count; i++) {
    const angle = random() * Math.PI * 2;
    const distance = m.minDistance + random() * m.distanceRange;
    const height = m.minHeight + random() * m.heightRange;
    const width = m.minWidth + random() * m.widthRange;
    const mesa = new THREE.Mesh(
      new THREE.CylinderGeometry(width * m.taper, width, height, 7),
      materials[i % materials.length],
    );
    mesa.position.set(Math.cos(angle) * distance, height / 2 - m.sink, Math.sin(angle) * distance);
    mesa.rotation.y = random();
    mesa.scale.z = 0.6 + random() * 0.6;
    scene.add(mesa);
  }
}

export function addWoodsHorizon(scene: THREE.Scene): void {
  const random = createRng(HORIZON_SEED);
  addMountainRing(scene, WOODS, random);

  const hillMaterial = flatMaterial(HILL_COLOR);
  const hill = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < HILL_COUNT; i++) {
    const angle = random() * Math.PI * 2;
    const distance = HILL_MIN_DISTANCE + random() * HILL_DISTANCE_RANGE;
    const size = HILL_MIN_SIZE + random() * HILL_SIZE_RANGE;
    const mesh = new THREE.Mesh(hill, hillMaterial);
    mesh.scale.set(size * 1.6, size * 0.45, size);
    mesh.position.set(Math.cos(angle) * distance, -size * 0.08, Math.sin(angle) * distance);
    mesh.rotation.y = random() * 3;
    scene.add(mesh);
  }
}
