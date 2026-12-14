// Hay bales on the outside of the sharpest corners: five per corner, centered
// on the point of peak curvature, beside the track on the outer side.

import * as THREE from 'three';
import type { Track } from '../../sim/track';
import { flatMaterial } from '../materials';

const BALE_COLOR = 0xf0c75a;
const BALE_RADIUS = 0.75;
const BALE_LENGTH = 1.3;
/** Corners with centerline |curvature| below this get no bales, 1/units. */
const MIN_CURVATURE = 0.09;
/** Centerline samples between candidate corner peaks. */
const SCAN_STEP = 4;
/** A peak must be the sharpest point within this many samples either side. */
const PEAK_WINDOW = 40;
/** Bales per corner either side of the peak. */
const BALES_EACH_SIDE = 2;
/** Centerline samples between neighboring bales. */
const BALE_SPACING_SAMPLES = 22;
/** Distance of the bales beyond the edge of the racing surface, units. */
const OUTSET_FROM_EDGE = 2.6;

export function addHayBales(scene: THREE.Scene, track: Track): void {
  const { centerline, normals } = track;
  const curvature = track.centerLane.curvature;
  const n = centerline.length;
  const geometry = new THREE.CylinderGeometry(BALE_RADIUS, BALE_RADIUS, BALE_LENGTH, 10);
  geometry.rotateZ(Math.PI / 2);
  const material = flatMaterial(BALE_COLOR);
  const outset = track.definition.width / 2 + OUTSET_FROM_EDGE;

  for (let i = 0; i < n; i += SCAN_STEP) {
    const sharpness = Math.abs(curvature[i]);
    if (sharpness < MIN_CURVATURE) continue;
    let isPeak = true;
    for (let d = -PEAK_WINDOW; d <= PEAK_WINDOW; d += SCAN_STEP) {
      if (Math.abs(curvature[(i + d + n) % n]) > sharpness) isPeak = false;
    }
    if (!isPeak) continue;

    // Outside of the corner is against the turn direction along the normal.
    const offset = -Math.sign(curvature[i]) * outset;
    for (let b = -BALES_EACH_SIDE; b <= BALES_EACH_SIDE; b++) {
      const j = (i + b * BALE_SPACING_SAMPLES + n) % n;
      const bale = new THREE.Mesh(geometry, material);
      bale.position.set(
        centerline[j].x + normals[j].x * offset,
        BALE_RADIUS,
        centerline[j].z + normals[j].z * offset,
      );
      bale.rotation.y = Math.atan2(normals[j].x, normals[j].z);
      bale.castShadow = bale.receiveShadow = true;
      scene.add(bale);
    }
  }
}
