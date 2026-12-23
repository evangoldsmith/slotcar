// The crossover bridge: low parapets along the deck edges with a handrail or
// lamps, the deck's underside, and pillars down to the ground (the terrain, on a
// mountain), kept clear of the road that passes underneath (and of a tunnel's
// walls). Wood on Pinewood, stone with a pale coping on Summit, concrete on
// Harbor, a wooden trestle with cross-braced bents on the Desert, cream deck
// sides on stacks of books in the Living Room (bookStacks.ts) and painted in
// the track's color on the Theme Park.

import * as THREE from 'three';
import type { Track } from '../sim/track';
import type { BridgeStyle } from '../sim/trackData';
import { BRIDGE_DECK_DEPTH } from '../sim/trackChecks';
import { addBookStacks } from './bookStacks';
import { createColorBatch } from './scenery/colorBatch';
import { profileStrip, ribbon, type ProfilePoint } from './ribbons';
import { bridgeTexture, BRIDGE_TILE } from './textures/bridge';
import { TUNNEL_WALL_THICKNESS } from './tunnel';

/** Bridge color by the crossover's style. */
const STYLE_COLORS: Record<BridgeStyle, number> = {
  wood: 0x9c6f49,
  stone: 0x8b8f94,
  concrete: 0xb3b8c1,
  trestle: 0x93653a,
  books: 0xd2ccc0,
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
const PARAPET_HEIGHT = 0.3;
const PARAPET_THICKNESS = 0.13;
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
export function distanceToLowerRoad(track: Track, lower: number, x: number, z: number): number {
  const n = track.centerline.length;
  const before = track.centerline[(lower - 1 + n) % n];
  const after = track.centerline[(lower + 1) % n];
  const at = track.centerline[lower];
  const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
  const tx = (after.x - before.x) / length;
  const tz = (after.z - before.z) / length;
  return Math.abs((x - at.x) * tz - (z - at.z) * tx);
}

/** Trestle bents: the cross-beam under the deck and the X braces between a pair of pillars, units. */
const TRESTLE_BEAM = 0.32;
const TRESTLE_BRACE = 0.16;

function addPillars(
  scene: THREE.Scene,
  track: Track,
  lower: number,
  color: number,
  style: BridgeStyle,
): void {
  const halfWidth = track.definition.width / 2;
  const batch = createColorBatch();
  const shade = (by: number) => new THREE.Color(color).multiplyScalar(by);
  // Clear of the lower road, and of a tunnel's walls when it runs through one.
  const tunnel = track.definition.kind === 'path' ? track.definition.data.tunnel : null;
  const clearance = Math.max(
    halfWidth + PILLAR_LOWER_ROAD_CLEARANCE,
    tunnel ? tunnel.halfWidth + TUNNEL_WALL_THICKNESS + PILLAR_SIZE / 2 : 0,
  );
  for (let i = 0; i < track.centerline.length; i += PILLAR_SPACING_SAMPLES) {
    if (track.bump[i] < PILLAR_MIN_BUMP) continue;
    const feet: THREE.Vector3[] = [];
    const top = track.elevation[i] - BRIDGE_DECK_DEPTH;
    for (const side of [-1, 1]) {
      const out = side * (halfWidth + PILLAR_OUTSET);
      const x = track.centerline[i].x + track.normals[i].x * out;
      const z = track.centerline[i].z + track.normals[i].z * out;
      if (distanceToLowerRoad(track, lower, x, z) < clearance) continue;
      const foot = track.terrain.height(x, z);
      const height = top - foot;
      if (height < PILLAR_MIN_HEIGHT) continue;
      const turn = Math.atan2(track.normals[i].x, track.normals[i].z);
      const box = (width: number, tall: number, y: number, tint: THREE.ColorRepresentation) =>
        batch.box(width, tall, width, tint, x, y, z, turn);
      const middle = foot + (height - PILLAR_FOOT) / 2;
      const full = height + PILLAR_FOOT;
      if (style === 'stone') {
        // Courses of stone, narrowing upward, under a wide cap.
        const courses = Math.max(1, Math.round(full / 0.42));
        for (let k = 0; k < courses; k++) {
          const t = k / courses;
          box(
            PILLAR_SIZE * (1.45 - t * 0.35) + (k % 2) * 0.05,
            full / courses + 0.01,
            foot - PILLAR_FOOT + ((k + 0.5) * full) / courses,
            shade(0.82 + ((k * 7) % 5) * 0.06),
          );
        }
        box(PILLAR_SIZE * 1.5, 0.16, top - 0.08, COPING_COLOR);
      } else if (style === 'concrete') {
        batch.add(
          new THREE.CylinderGeometry(PILLAR_SIZE * 0.5, PILLAR_SIZE * 0.55, full, 12),
          shade(0.92),
          new THREE.Matrix4().makeTranslation(x, middle, z),
        );
        batch.add(
          new THREE.CylinderGeometry(PILLAR_SIZE * 0.57, PILLAR_SIZE * 0.57, 0.3, 12),
          0xe2483a,
          new THREE.Matrix4().makeTranslation(x, foot + 0.55, z),
        );
        box(PILLAR_SIZE * 1.5, 0.22, top - 0.11, shade(0.85));
      } else {
        box(style === 'wood' ? PILLAR_SIZE * 0.66 : PILLAR_SIZE, full, middle, shade(0.95));
        box(PILLAR_SIZE * 1.3, 0.14, foot + 0.05, 0x8d8b84);
        if (style === 'painted') {
          for (let y = 0.35; y < height - 0.2; y += 0.5)
            box(PILLAR_SIZE * 1.03, 0.22, foot + y, 0xe8493c);
        }
      }
      feet.push(new THREE.Vector3(x, foot, z));
    }
    if ((style === 'trestle' || style === 'wood') && feet.length === 2) {
      addBent(batch, feet[0], feet[1], top, color);
    }
  }
  const pillars = batch.build();
  if (pillars) scene.add(pillars);
}

/** A beam across under the deck and an X of braces between two pillars. */
function addBent(
  batch: ReturnType<typeof createColorBatch>,
  a: THREE.Vector3,
  b: THREE.Vector3,
  top: number,
  color: number,
): void {
  const middle = a.clone().add(b).multiplyScalar(0.5);
  const span = Math.hypot(b.x - a.x, b.z - a.z);
  const turn = -Math.atan2(b.z - a.z, b.x - a.x);
  batch.box(
    span + PILLAR_SIZE * 2,
    TRESTLE_BEAM,
    PILLAR_SIZE,
    color,
    middle.x,
    top - TRESTLE_BEAM / 2,
    middle.z,
    turn,
  );
  const bottom = Math.max(a.y, b.y) + 0.2;
  const rise = top - TRESTLE_BEAM - bottom;
  if (rise < 0.6) return;
  const length = Math.hypot(span, rise);
  const tilt = Math.atan2(rise, span);
  for (const sign of [-1, 1]) {
    const matrix = new THREE.Matrix4()
      .makeRotationY(turn)
      .multiply(new THREE.Matrix4().makeRotationZ(sign * tilt))
      .scale(new THREE.Vector3(length, TRESTLE_BRACE, TRESTLE_BRACE))
      .setPosition(middle.x, bottom + rise / 2, middle.z);
    batch.add(new THREE.BoxGeometry(1, 1, 1), color, matrix);
  }
}

/** Lamps strung along a painted bridge, or lanterns on a wooden one: spacing in samples. */
const LAMP_SAMPLES = 9;

/** Posts and a handrail on top of the parapets, and lamps where the style has them. */
function addRailings(
  scene: THREE.Scene,
  track: Track,
  style: BridgeStyle,
  raised: (i: number) => boolean,
  edge: number,
): void {
  const { centerline, normals, elevation } = track;
  const batch = createColorBatch();
  const lamps = createColorBatch();
  const n = centerline.length;
  const at = (i: number, side: number) => ({
    x: centerline[i].x + normals[i].x * side * (edge + PARAPET_THICKNESS / 2),
    z: centerline[i].z + normals[i].z * side * (edge + PARAPET_THICKNESS / 2),
    y: elevation[i] + PARAPET_HEIGHT,
  });
  for (let i = 0; i < n; i++) {
    if (!raised(i)) continue;
    for (const side of [-1, 1]) {
      const p = at(i, side);
      const turn = Math.atan2(normals[i].x, normals[i].z);
      if (style === 'wood' && i % 6 === 0) {
        batch.box(0.09, 0.24, 0.09, 0x8f6742, p.x, p.y + 0.1, p.z, turn);
        if (raised((i + 6) % n)) {
          const q = at((i + 6) % n, side);
          const length = Math.hypot(q.x - p.x, q.z - p.z);
          batch.box(
            length + 0.06,
            0.06,
            0.13,
            0xa87d50,
            (p.x + q.x) / 2,
            (p.y + q.y) / 2 + 0.23,
            (p.z + q.z) / 2,
            -Math.atan2(q.z - p.z, q.x - p.x),
          );
        }
      }
      if (style === 'painted' && i % LAMP_SAMPLES === 0) {
        lamps.add(
          new THREE.IcosahedronGeometry(0.085, 1),
          [0xffe08a, 0xff8d7a, 0x8fd0ff][Math.floor(i / LAMP_SAMPLES) % 3],
          new THREE.Matrix4().makeTranslation(p.x, p.y + 0.07, p.z),
        );
      }
      if (style === 'concrete' && i % 30 === 0) {
        batch.box(0.1, 0.5, 0.1, 0x3a4152, p.x, p.y + 0.2, p.z, turn);
        lamps.add(
          new THREE.SphereGeometry(0.13, 8, 6),
          0xfff0bd,
          new THREE.Matrix4().makeTranslation(p.x, p.y + 0.54, p.z),
        );
      }
    }
  }
  const rails = batch.build();
  if (rails) scene.add(rails);
  const glow = lamps.build();
  if (glow) {
    glow.material = new THREE.MeshBasicMaterial({ vertexColors: true });
    glow.castShadow = glow.receiveShadow = false;
    scene.add(glow);
  }
}

export function addBridge(scene: THREE.Scene, track: Track): void {
  if (!track.crossing) return;
  const definition = track.definition;
  if (definition.kind !== 'path' || !definition.data.crossover) return;
  const style = definition.data.crossover.style;
  const painted = definition.data.crossover.color;
  const color =
    style === 'painted' && painted ? new THREE.Color(painted).getHex() : STYLE_COLORS[style];
  const { elevation } = track;
  // On flat ground the road's height is its raise; on a mountain only the bridge's own raise counts.
  // (Crests raise the road too, but they are not bridge.)
  const lift =
    definition.data.terrain || definition.data.crests.length > 0 ? track.bump : elevation;
  const raised = (i: number) => lift[i] > RAISED_HEIGHT;
  const edge = track.definition.width / 2 + DECK_OVERHANG;
  const options = { only: raised, castShadow: true };
  // Each side in one shape: up the outside of the deck, over the parapet and down its inside.
  const side: ProfilePoint[] = [
    { at: edge + PARAPET_THICKNESS, lift: -BRIDGE_DECK_DEPTH, u: 0 },
    { at: edge + PARAPET_THICKNESS, lift: PARAPET_HEIGHT, u: 0.62 },
    { at: edge, lift: PARAPET_HEIGHT, u: 0.8 },
    { at: edge, lift: 0, u: 1 },
  ];
  for (const profile of [side, side.map((p) => ({ ...p, at: -p.at })).reverse()]) {
    scene.add(
      profileStrip(
        track,
        profile,
        new THREE.MeshLambertMaterial({
          map: bridgeTexture(style, color),
          vertexColors: true,
          flatShading: true,
        }),
        { ...options, tile: BRIDGE_TILE },
      ),
    );
  }
  const deck = edge + PARAPET_THICKNESS;
  scene.add(ribbon(track, -deck, deck, -BRIDGE_DECK_DEPTH, () => color, options));
  if (style === 'stone') {
    for (const sign of [-1, 1]) {
      const middle = sign * (edge + PARAPET_THICKNESS / 2);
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
  addRailings(scene, track, style, raised, edge);
  if (style === 'books') {
    addBookStacks(scene, track, definition.data.scenery.room?.bookColors ?? ['#3b6ea5']);
  } else {
    addPillars(scene, track, track.crossing.lower, color, style);
  }
}
