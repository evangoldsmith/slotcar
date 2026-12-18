// The crossover bridge: fascia along the deck edges, low parapets, the deck's
// underside, and square pillars down to the ground (the terrain, on a
// mountain), kept clear of the road that passes underneath (and of a tunnel's
// walls). Wood on Pinewood, stone with a pale coping on Summit, concrete on
// Harbor.

import * as THREE from 'three';
import type { Track } from '../sim/track';
import type { BridgeStyle } from '../sim/trackData';
import { BRIDGE_DECK_DEPTH } from '../sim/trackChecks';
import { flatMaterial } from './materials';
import { ribbon, wall } from './ribbons';
import { TUNNEL_WALL_THICKNESS } from './tunnel';

/** Bridge color by the crossover's style. */
const STYLE_COLORS: Record<BridgeStyle, number> = {
  wood: 0xa8764f,
  stone: 0x9aa0a8,
  concrete: 0xcfd3da,
  trestle: 0x9c6a3c,
  books: 0xf1ebe0,
  painted: 0xf2c23e,
};
/** Stone parapets carry a lighter coping this much wider than the wall, units. */
const COPING_COLOR = 0xc4c8ce;
const COPING_WIDTH = 0.36;
const COPING_THICKNESS = 0.1;
/** Road this high or higher is drawn as bridge, units. */
const RAISED_HEIGHT = 0.3;
/** Deck edges sit this far beyond each edge of the racing surface (the border's edge), units. */
const DECK_OVERHANG = 1.0;
/** Fascia and parapets start this far above the road, so they meet the border cleanly, units. */
const EDGE_LIFT = 0.02;
const PARAPET_HEIGHT = 0.6;
const PILLAR_SIZE = 0.6;
/** Pillars stand this far beyond each edge of the racing surface, units. */
const PILLAR_OUTSET = 0.4;
/** A pillar every this many centerline samples, where the bump is at least this high. */
const PILLAR_SPACING_SAMPLES = 14;
const PILLAR_MIN_BUMP = 0.8;
/** Pillars keep this far beyond the lower road's edge, units. */
const PILLAR_LOWER_ROAD_CLEARANCE = 1.8;
/** Pillars reach this far into the ground so a slope never shows under them, units. */
const PILLAR_FOOT = 0.3;
/** Shortest pillar worth drawing, units. */
const PILLAR_MIN_HEIGHT = 0.3;

/** Distance from a point to the lower road's line through the crossing, units. */
function distanceToLowerRoad(track: Track, lower: number, x: number, z: number): number {
  const n = track.centerline.length;
  const before = track.centerline[(lower - 1 + n) % n];
  const after = track.centerline[(lower + 1) % n];
  const at = track.centerline[lower];
  const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
  const tx = (after.x - before.x) / length;
  const tz = (after.z - before.z) / length;
  return Math.abs((x - at.x) * tz - (z - at.z) * tx);
}

function addPillars(scene: THREE.Scene, track: Track, lower: number, color: number): void {
  const halfWidth = track.definition.width / 2;
  const material = flatMaterial(color);
  // Clear of the lower road, and of a tunnel's walls when it runs through one.
  const tunnel = track.definition.kind === 'path' ? track.definition.data.tunnel : null;
  const clearance = Math.max(
    halfWidth + PILLAR_LOWER_ROAD_CLEARANCE,
    tunnel ? tunnel.halfWidth + TUNNEL_WALL_THICKNESS + PILLAR_SIZE / 2 : 0,
  );
  for (let i = 0; i < track.centerline.length; i += PILLAR_SPACING_SAMPLES) {
    if (track.bump[i] < PILLAR_MIN_BUMP) continue;
    for (const side of [-1, 1]) {
      const out = side * (halfWidth + PILLAR_OUTSET);
      const x = track.centerline[i].x + track.normals[i].x * out;
      const z = track.centerline[i].z + track.normals[i].z * out;
      if (distanceToLowerRoad(track, lower, x, z) < clearance) {
        continue;
      }
      const foot = track.terrain.height(x, z);
      const height = track.elevation[i] - BRIDGE_DECK_DEPTH - foot;
      if (height < PILLAR_MIN_HEIGHT) continue;
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(PILLAR_SIZE, height + PILLAR_FOOT, PILLAR_SIZE),
        material,
      );
      pillar.position.set(x, foot + (height - PILLAR_FOOT) / 2, z);
      pillar.castShadow = pillar.receiveShadow = true;
      scene.add(pillar);
    }
  }
}

export function addBridge(scene: THREE.Scene, track: Track): void {
  if (!track.crossing) return;
  const definition = track.definition;
  if (definition.kind !== 'path' || !definition.data.crossover) return;
  const style = definition.data.crossover.style;
  const color = STYLE_COLORS[style];
  const { elevation } = track;
  // On flat ground the road's height is its raise; on a mountain only the bridge's own raise counts.
  const lift = definition.data.terrain ? track.bump : elevation;
  const raised = (i: number) => lift[i] > RAISED_HEIGHT;
  const edge = track.definition.width / 2 + DECK_OVERHANG;
  const options = { only: raised, castShadow: true };
  for (const side of [-1, 1]) {
    const offset = side * edge;
    scene.add(
      wall(
        track,
        offset,
        (i) => elevation[i] + EDGE_LIFT,
        (i) => elevation[i] - BRIDGE_DECK_DEPTH,
        color,
        options,
      ),
    );
    scene.add(
      wall(
        track,
        offset,
        (i) => elevation[i] + PARAPET_HEIGHT,
        (i) => elevation[i] + EDGE_LIFT,
        color,
        options,
      ),
    );
  }
  scene.add(ribbon(track, -edge, edge, -BRIDGE_DECK_DEPTH, () => color, options));
  if (style === 'stone') {
    for (const side of [-1, 1]) {
      const middle = side * edge;
      scene.add(
        ribbon(
          track,
          middle - COPING_WIDTH / 2,
          middle + COPING_WIDTH / 2,
          PARAPET_HEIGHT + COPING_THICKNESS,
          () => COPING_COLOR,
          options,
        ),
      );
    }
  }
  addPillars(scene, track, track.crossing.lower, color);
}
