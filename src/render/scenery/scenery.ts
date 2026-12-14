// Places all scenery in the demo's order from one Park-Miller generator
// (seed 7), so trees, bales and grandstand fans land exactly where they did.

import type * as THREE from 'three';
import { createParkMillerRng } from '../../sim/rng';
import type { Track } from '../../sim/track';
import { addGrandstand } from './grandstand';
import { addHayBales } from './hayBales';
import { addTrees } from './trees';

const SCENERY_SEED = 7;

export function addScenery(scene: THREE.Scene, track: Track): void {
  const random = createParkMillerRng(SCENERY_SEED);
  addTrees(scene, track.centerline, random);
  addHayBales(scene, track);
  addGrandstand(scene, random);
}
