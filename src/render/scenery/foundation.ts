// Standing a building on uneven ground: it sits at the highest ground under
// its footprint, and a concrete plinth fills the gap down to the lowest, so
// nothing floats or sinks into a hillside. On flat ground there is no plinth.

import * as THREE from 'three';
import type { Footprint } from '../../sim/footprint';
import type { HeightField } from '../../sim/terrain';
import { flatMaterial } from '../materials';

const PLINTH_COLOR = 0xc9c4b8;
/** The plinth reaches this far below the lowest ground, so its foot never shows, units. */
const PLINTH_SINK = 0.4;
/** Ground flatter than this under a footprint needs no plinth, units. */
const FLAT_ENOUGH = 0.05;
/** Samples per side of the footprint when looking for its highest and lowest ground. */
const SAMPLES_PER_SIDE = 4;

export interface Foundation {
  /** Height the building stands at, units. */
  base: number;
  /** The plinth under it, in world space, or null on flat ground. */
  plinth: THREE.Mesh | null;
}

/** Where a footprint's building stands, and the plinth that holds it up. */
export function foundation(footprint: Footprint, ground: HeightField): Foundation {
  const { at, turn, minX, maxX, minZ, maxZ } = footprint;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  let high = -Infinity;
  let low = Infinity;
  for (let i = 0; i <= SAMPLES_PER_SIDE; i++) {
    for (let j = 0; j <= SAMPLES_PER_SIDE; j++) {
      const x = minX + ((maxX - minX) * i) / SAMPLES_PER_SIDE;
      const z = minZ + ((maxZ - minZ) * j) / SAMPLES_PER_SIDE;
      // Same turn as three.js rotation.y.
      const height = ground(at.x + x * cos + z * sin, at.z - x * sin + z * cos);
      high = Math.max(high, height);
      low = Math.min(low, height);
    }
  }
  if (high - low < FLAT_ENOUGH) return { base: high, plinth: null };
  const depth = high - low + PLINTH_SINK;
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(maxX - minX, depth, maxZ - minZ),
    flatMaterial(PLINTH_COLOR),
  );
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  plinth.position.set(
    at.x + centerX * cos + centerZ * sin,
    high - depth / 2,
    at.z - centerX * sin + centerZ * cos,
  );
  plinth.rotation.y = turn;
  plinth.castShadow = plinth.receiveShadow = true;
  return { base: high, plinth };
}
