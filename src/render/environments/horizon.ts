// The far horizon: a ring of blue-grey mountains (the tall ones snow-capped)
// and, around the woods, low green hills closer in. Around a mountain track
// the ring is taller, almost all snow-capped, with no hills. Behind the town
// there are only low green-blue hills, on the land side. Not fogged, so they
// read as distant shapes rather than vanishing. Around the desert, a ring of
// flat-topped mesas.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { byDetail } from '../detail';
import type { DesertScenery } from '../../sim/themes/desertData';
import { butteGeometry } from '../desert/canyonRocks';
import { createRockBatch } from '../desert/rock';
import { leafTint } from '../scenery/foliage';
import { addCopies, standing, type Copy } from '../scenery/instances';
import { shapeMaterial, shapeOf } from '../scenery/shapes';
import { groundMaterial, meadow } from '../textures/ground';
import { addPeaks, type PeakShape } from './peaks';

const HORIZON_SEED = 11;

const MOUNTAIN_COUNT = 28;
const MOUNTAIN_COLOR = 0x7d94ab;
const SNOW_COLOR = 0xc3cbd6;
const MOUNTAIN_MIN_DISTANCE = 950;
const MOUNTAIN_DISTANCE_RANGE = 280;
const MOUNTAIN_MIN_HEIGHT = 170;
const MOUNTAIN_HEIGHT_RANGE = 200;
const MOUNTAIN_MIN_RADIUS = 140;
const MOUNTAIN_RADIUS_RANGE = 170;
/** Mountains are sunk this far so their bases hide below the horizon, units. */
const MOUNTAIN_SINK = 20;
/** Mountains taller than this get a snow cap, units. */
const SNOW_MIN_HEIGHT = 210;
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
  color: 0x8fa0b2,
  dark: 0x6f8198,
  foot: 0x6f8f86,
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
  color: 0x71907a,
  dark: 0x5a7a68,
  foot: 0x5d8757,
  angleFrom: Math.PI * 0.8,
  angleRange: Math.PI * 0.9,
};

const HILL_COUNT = 26;
/** Trees on each hill. */
const HILL_TREES = 90;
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
  /** The shaded rock, and the forest or scree round the foot. */
  dark: number;
  foot: number;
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
  dark: 0x5f7690,
  foot: 0x688a7c,
  angleFrom: 0,
  angleRange: Math.PI * 2,
};

function addMountainRing(scene: THREE.Scene, range: Range, random: () => number): void {
  const peaks: PeakShape[] = [];
  for (let i = 0; i < range.count; i++) {
    // Evenly round the ring with some wander, so there are no holes in it.
    const angle = range.angleFrom + ((i + random() * 0.9) / range.count) * range.angleRange;
    const distance = MOUNTAIN_MIN_DISTANCE + random() * MOUNTAIN_DISTANCE_RANGE;
    const height = range.minHeight + random() * range.heightRange;
    const radius = range.minRadius + random() * range.radiusRange;
    const at = { x: Math.cos(angle) * distance, z: Math.sin(angle) * distance };
    peaks.push({ ...at, radius: radius * 1.15, height, turn: random() * 6 });
    // A lower shoulder beside it.
    const aside = angle + (random() - 0.5) * 0.34;
    const nearer = distance - radius * 0.35;
    peaks.push({
      x: Math.cos(aside) * nearer,
      z: Math.sin(aside) * nearer,
      radius: radius * 0.85,
      height: height * (0.42 + random() * 0.2),
      turn: random() * 6,
    });
  }
  addPeaks(
    scene,
    peaks,
    {
      rock: range.color,
      dark: range.dark,
      foot: range.foot,
      snow: SNOW_COLOR,
      snowLine:
        range.snowMinHeight === Infinity ? Infinity : range.snowMinHeight * (1 - range.snowShare),
    },
    MOUNTAIN_SINK,
  );
}

/** The tall, snowy ring around a mountain track. */
export function addMountainHorizon(scene: THREE.Scene): void {
  addMountainRing(scene, ALPINE, createRng(HORIZON_SEED));
}

/** Low hills behind the town, none over the sea. */
export function addCityHorizon(scene: THREE.Scene): void {
  addMountainRing(scene, CITY_HILLS, createRng(HORIZON_SEED));
}

/** The desert's horizon: a ring of flat-topped mesas and a few thin spires, in the canyon's own sandstone. */
const DESERT_MESAS = {
  count: 30,
  minDistance: 820,
  distanceRange: 380,
  minHeight: 70,
  heightRange: 170,
  minWidth: 70,
  widthRange: 190,
  /** Every so many is a spire this share as wide. */
  spireEvery: 4,
  spireShare: 0.3,
  sink: 8,
  /** The beds repeat this far up, and one picture of grain covers this much, units. */
  beds: 210,
  grain: 110,
};

export function addDesertHorizon(scene: THREE.Scene, desert: DesertScenery): void {
  const random = createRng(HORIZON_SEED);
  const m = DESERT_MESAS;
  const batch = createRockBatch({
    layers: desert.rockColors.map((c) => new THREE.Color(c).lerp(new THREE.Color(0xd9b48c), 0.35)),
    cap: desert.rockCap,
    beds: m.beds,
    grain: m.grain,
    fog: false,
  });
  for (let i = 0; i < m.count; i++) {
    const angle = ((i + random() * 0.8) / m.count) * Math.PI * 2;
    const distance = m.minDistance + random() * m.distanceRange;
    const spire = i % m.spireEvery === 1;
    const width = (m.minWidth + random() * m.widthRange) * (spire ? m.spireShare : 1);
    const mesa = butteGeometry(
      {
        at: { x: Math.cos(angle) * distance, z: Math.sin(angle) * distance },
        radiusX: width,
        radiusZ: width * (spire ? 1 : 0.55 + random() * 0.6),
        height: (m.minHeight + random() * m.heightRange) * (spire ? 1.2 : 1),
        turn: random() * 3,
      },
      1.5,
    );
    mesa.translate(0, -m.sink, 0);
    batch.add(mesa);
  }
  const ring = batch.build();
  if (!ring) return;
  ring.castShadow = ring.receiveShadow = false;
  scene.add(ring);
}

export function addWoodsHorizon(scene: THREE.Scene): void {
  const random = createRng(HORIZON_SEED);
  addMountainRing(scene, WOODS, random);

  const hills: Copy[] = [];
  const trees: Copy[] = [];
  const surface = new THREE.Vector3();
  for (let i = 0; i < HILL_COUNT; i++) {
    const angle = ((i + random() * 0.8) / HILL_COUNT) * Math.PI * 2;
    const distance = HILL_MIN_DISTANCE + random() * HILL_DISTANCE_RANGE;
    const size = HILL_MIN_SIZE + random() * HILL_SIZE_RANGE;
    const matrix = standing(
      Math.cos(angle) * distance,
      -size * 0.08,
      Math.sin(angle) * distance,
      random() * 3,
      [size * 1.7, size * 0.42, size * 1.1],
    );
    hills.push({ matrix, tint: leafTint(random, 0.2) });
    // Woods over the hill, thicker toward its foot.
    for (let k = 0; k < byDetail(HILL_TREES, HILL_TREES / 3); k++) {
      const around = random() * Math.PI * 2;
      const down = Math.sqrt(random()) * 0.97;
      surface.set(
        Math.cos(around) * down,
        Math.sqrt(1 - down * down) * 0.985,
        Math.sin(around) * down,
      );
      surface.applyMatrix4(matrix);
      if (surface.y < 0) continue;
      const tall = 1.6 + random() * 1.6;
      trees.push({
        matrix: standing(surface.x, surface.y - 0.8, surface.z, around, [tall, tall * 1.25, tall]),
        tint: leafTint(random, 0.3),
      });
    }
  }
  addCopies(
    scene,
    new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    groundMaterial({ ...meadow(1), patch: 160, mown: undefined }),
    hills,
    { cell: 420 },
  );
  const farTree = shapeOf([
    {
      geometry: new THREE.ConeGeometry(1.5, 3, 5),
      color: 0x2f6b3c,
      top: 0x5b9a50,
      at: [0, 1.6, 0],
    },
  ]);
  addCopies(scene, farTree, shapeMaterial(), trees, { cell: 420 });
}
