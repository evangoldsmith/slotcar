// Trees scattered around the table: pines (cones) and round trees, kept off
// the track and out of the grandstand. Placement uses the shared scenery
// generator, so every tree lands where it did in the demo.

import * as THREE from 'three';
import type { Rng } from '../../sim/rng';
import type { Vec2 } from '../../sim/vec';
import { flatMaterial } from '../materials';

const MAX_TREES = 110;
const MAX_ATTEMPTS = 900;
/** Trees are scattered over a field this wide (x) and deep (z), centered on the origin, units. */
const FIELD_WIDTH = 190;
const FIELD_DEPTH = 150;
/** Closest a tree may stand to the track centerline, units. */
const MIN_TRACK_CLEARANCE = 6.5;
/** Every n-th centerline sample is checked for clearance. */
const CLEARANCE_SAMPLE_STEP = 8;
/** Area kept clear for the grandstand, units. */
const GRANDSTAND_KEEP_OUT = { minX: -40, maxX: 30, minZ: 30, maxZ: 44 };
const MIN_SCALE = 0.7;
const SCALE_RANGE = 0.8;
/** Share of trees that are pines rather than round trees. */
const PINE_SHARE = 0.6;
/** Random rotation range around the trunk, radians. */
const MAX_ROTATION = 6;

const TRUNK_COLOR = 0x8a5a3b;
const LEAF_COLORS = [0x4fae5a, 0x62bf5f, 0x3e9a52, 0x7cc95e];

/** Distance from (x, z) to the nearest checked centerline sample. */
function distanceToTrack(samples: readonly Vec2[], x: number, z: number): number {
  let best = 1e9;
  for (const p of samples) best = Math.min(best, (p.x - x) ** 2 + (p.z - z) ** 2);
  return Math.sqrt(best);
}

function inGrandstandArea(x: number, z: number): boolean {
  const k = GRANDSTAND_KEEP_OUT;
  return x > k.minX && x < k.maxX && z > k.minZ && z < k.maxZ;
}

export function addTrees(scene: THREE.Scene, centerline: readonly Vec2[], random: Rng): void {
  const samples = centerline.filter((_, i) => i % CLEARANCE_SAMPLE_STEP === 0);
  const trunkGeometry = new THREE.CylinderGeometry(0.25, 0.32, 1.2, 6);
  const trunkMaterial = flatMaterial(TRUNK_COLOR);
  const pineGeometry = new THREE.ConeGeometry(1.6, 3.4, 7);
  const roundGeometry = new THREE.IcosahedronGeometry(1.5, 0);
  const leafMaterials = LEAF_COLORS.map((c) => flatMaterial(c));

  let placed = 0;
  for (let attempt = 0; attempt < MAX_ATTEMPTS && placed < MAX_TREES; attempt++) {
    const x = (random() - 0.5) * FIELD_WIDTH;
    const z = (random() - 0.5) * FIELD_DEPTH;
    if (distanceToTrack(samples, x, z) < MIN_TRACK_CLEARANCE) continue;
    if (inGrandstandArea(x, z)) continue;

    // The draw order below matches the demo exactly; changing it moves every tree.
    const scale = MIN_SCALE + random() * SCALE_RANGE;
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
    trunk.position.y = 0.6;
    tree.add(trunk);
    const leafGeometry = random() < PINE_SHARE ? pineGeometry : roundGeometry;
    const leaves = new THREE.Mesh(
      leafGeometry,
      leafMaterials[Math.floor(random() * LEAF_COLORS.length)],
    );
    leaves.position.y = 2.6;
    tree.add(leaves);
    tree.traverse((o) => {
      o.castShadow = true;
    });
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    tree.rotation.y = random() * MAX_ROTATION;
    scene.add(tree);
    placed++;
  }
}
