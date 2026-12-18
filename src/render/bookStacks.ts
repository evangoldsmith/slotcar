// The Living Room's crossover ramp rests on stacks of hardback books instead
// of pillars: a stack every few samples where the deck is high enough,
// kept clear of the road passing underneath. Each book lies crosswise under
// the deck, with colored covers and spine and cream pages showing on three
// sides. All books are one merged mesh.

import * as THREE from 'three';
import { createRng } from '../sim/rng';
import type { Track } from '../sim/track';
import { BRIDGE_DECK_DEPTH } from '../sim/trackChecks';
import { distanceToLowerRoad } from './bridge';
import { createColorBatch, type ColorBatch } from './scenery/colorBatch';

const BOOK_SEED = 17;
/** A stack every this many samples, where the bridge raises the road at least this much, units. */
const STACK_SPACING_SAMPLES = 8;
const STACK_MIN_BUMP = 0.35;
/** Stacks need at least this much room under the deck, units. */
const STACK_MIN_HEIGHT = 0.6;
/** Stacks keep this far past the lower road's edge, units. */
const STACK_LOWER_ROAD_CLEARANCE = 3.0;
/** Books are this much wider than the road and this deep along it, units. */
const BOOK_EXTRA_WIDTH = 3.4;
const BOOK_DEPTH = 2.9;
/** Each book is between these thicknesses, units. */
const BOOK_MIN_THICKNESS = 0.38;
const BOOK_THICKNESS_RANGE = 0.32;
const COVER = 0.06;
const PAGES_COLOR = 0xf5efdf;

function addBook(
  batch: ColorBatch,
  width: number,
  thickness: number,
  depth: number,
  color: string,
  place: THREE.Matrix4,
): void {
  const piece = (w: number, h: number, d: number, x: number, y: number, tint: string | number) => {
    const matrix = place
      .clone()
      .multiply(new THREE.Matrix4().makeTranslation(x, y, 0))
      .multiply(new THREE.Matrix4().makeScale(w, h, d));
    batch.add(new THREE.BoxGeometry(1, 1, 1), tint, matrix);
  };
  piece(width, COVER, depth, 0, -thickness / 2 + COVER / 2, color);
  piece(width, COVER, depth, 0, thickness / 2 - COVER / 2, color);
  piece(COVER * 1.5, thickness, depth, -width / 2 + COVER * 0.75, 0, color);
  piece(width - 0.22, thickness - 2 * COVER, depth - 0.16, 0.05, 0, PAGES_COLOR);
}

export function addBookStacks(scene: THREE.Scene, track: Track, colors: readonly string[]): void {
  if (!track.crossing) return;
  const random = createRng(BOOK_SEED);
  const batch = createColorBatch();
  const width = track.definition.width + BOOK_EXTRA_WIDTH;
  const halfWidth = track.definition.width / 2;
  const n = track.centerline.length;
  for (let i = 0; i < n; i += STACK_SPACING_SAMPLES) {
    if (track.bump[i] < STACK_MIN_BUMP) continue;
    const top = track.elevation[i] - BRIDGE_DECK_DEPTH;
    if (top < STACK_MIN_HEIGHT) continue;
    const p = track.centerline[i];
    if (
      distanceToLowerRoad(track, track.crossing.lower, p.x, p.z) <
      halfWidth + STACK_LOWER_ROAD_CLEARANCE
    ) {
      continue;
    }
    const normal = track.normals[i];
    // Books lie across the road: local x along the normal.
    const turn = Math.atan2(-normal.z, normal.x);
    let y = 0;
    while (y < top - 0.05) {
      const thickness = Math.min(top - y, BOOK_MIN_THICKNESS + random() * BOOK_THICKNESS_RANGE);
      const bookWidth = width * (0.9 + random() * 0.12);
      const depth = BOOK_DEPTH * (0.85 + random() * 0.2);
      const color = colors[Math.floor(random() * colors.length)];
      const twist = (random() - 0.5) * 0.12;
      const place = new THREE.Matrix4()
        .makeRotationY(turn + twist)
        .setPosition(p.x, y + thickness / 2, p.z);
      addBook(batch, bookWidth, thickness, depth, color, place);
      y += thickness;
    }
  }
  const mesh = batch.build();
  if (mesh) scene.add(mesh);
}
