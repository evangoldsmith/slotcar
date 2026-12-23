// Spectators: small people with legs, arms, hair or a hat, in their own
// colors, drawn as instanced copies. Some stand, some hop, some throw their
// arms up, and some wave a flag, hold a balloon or a sign. The graphics chip
// moves them (update() only passes the time), so a full crowd costs a few
// draw calls and no work per fan. In the Living Room the crowd is wooden
// peg dolls instead.

import * as THREE from 'three';
import type { Rng } from '../../sim/rng';
import { byDetail } from '../detail';
import { addCopies, standing, type Copy } from './instances';
import { shapeOf, type ShapePiece } from './shapes';

const SHIRT_COLORS = [
  0xe8493c, 0x2f6fe0, 0xf2bf2e, 0xe9e6de, 0x8659d8, 0x22a898, 0xe9779b, 0xf08a33, 0x3f9a4c,
  0x2a3350, 0xc9d2dc, 0x7c2f3e,
];
const SKIN_COLORS = [0xe2b28a, 0xcf9a70, 0xb57d52, 0x8d5c3a, 0x643f28, 0xeac3a2];
const HAIR_COLORS = [0x2a211d, 0x4a3224, 0x7a5230, 0xb98a48, 0x8d4526, 0x9a9a9a, 0x1b1c22];
const HAT_COLORS = [0xe8493c, 0x2f6fe0, 0xf2bf2e, 0xefece4, 0x2a3350, 0x3f9a4c];
const TROUSER_COLORS = [0x3a4a6b, 0x2b2f3c, 0x6d5a45, 0x4d5b66, 0x8a8476, 0x33506e];

/** Shares of fans that hop, that throw their arms up, and that bring something to wave. */
const HOP_SHARE = 0.4;
const CHEER_SHARE = 0.45;
const PROP_SHARE = 0.17;
/** Hop height and rate of a cheering fan, units and hops per second. */
const HOP_HEIGHT = 0.17;
const HOP_RATE_MIN = 1.1;
const HOP_RATE_SPAN = 1.1;
/** Arms turn this far when fully up, radians. */
const ARMS_UP = 2.55;
/** Fans' sizes: adults around 1, and a share of children. */
const CHILD_SHARE = 0.14;
/** The crowd is split into squares this wide. Those farther than the reach are drawn simply, and wave nothing, units. */
const FAN_CELL = 24;
const NEAR_REACH = [42, 16] as const;
const HELD_REACH = 130;
/** Phones draw this share of the crowd. */
const LIGHT_SHARE = 0.32;

/** Which color a piece of a fan takes; see FAN_COLORS in the shader. */
const PART = { own: 0, shirt: 1, skin: 2, hair: 3, trousers: 4, sleeve: 5, hand: 6, held: 7 };
/** Height the arms turn about, and how far out the shoulders are, units. */
const SHOULDER = { x: 0.2, y: 0.74 };

/** Where one fan stands: feet position and the turn that faces the track. */
export interface FanSpot {
  x: number;
  y: number;
  z: number;
  facing: number;
}

export type FanStyle = 'people' | 'pegs';

export interface Fans {
  readonly object: THREE.Object3D;
  update(time: number): void;
}

/** A person facing −z, feet at 0, about 1.15 tall. Parts are white where a fan's own color goes. */
function person(
  headwear: 'short' | 'long' | 'cap' | 'beanie',
  fine: boolean,
): THREE.BufferGeometry {
  const pieces: ShapePiece[] = [];
  // Limbs are open tubes: nobody sees their ends.
  const tube = (top: number, foot: number, height: number) =>
    new THREE.CylinderGeometry(top, foot, height, 3, 1, true);
  for (const side of [-1, 1]) {
    pieces.push(
      {
        geometry: tube(0.095, 0.08, 0.42),
        color: 0x6a6a6a,
        top: 0xffffff,
        at: [side * 0.095, 0.2, 0],
        part: PART.trousers,
      },
      {
        geometry: tube(0.062, 0.056, 0.23),
        color: 0xe2e2e2,
        top: 0xffffff,
        at: [side * (SHOULDER.x + 0.035), SHOULDER.y - 0.1, 0],
        part: PART.sleeve,
      },
      {
        geometry: tube(0.05, 0.056, 0.2),
        color: 0xffffff,
        at: [side * (SHOULDER.x + 0.035), SHOULDER.y - 0.29, 0],
        part: PART.hand,
      },
    );
    if (fine) {
      pieces.push({
        geometry: new THREE.PlaneGeometry(0.036, 0.05).rotateY(Math.PI),
        color: 0x22201f,
        at: [side * 0.06, 0.975, -0.166],
      });
    }
  }
  pieces.push(
    {
      geometry: new THREE.CylinderGeometry(0.2, 0.17, 0.42, fine ? 6 : 4),
      color: 0xd6d6d6,
      top: 0xffffff,
      at: [0, 0.59, 0],
      scale: [1, 1, 0.72],
      part: PART.shirt,
    },
    {
      geometry: fine
        ? new THREE.SphereGeometry(0.172, 6, 4)
        : new THREE.OctahedronGeometry(0.18, 0),
      color: 0xf0f0f0,
      top: 0xffffff,
      at: [0, 0.96, 0],
      part: PART.skin,
    },
  );
  const dome = (radius: number, y: number, z: number): ShapePiece => ({
    geometry: new THREE.SphereGeometry(radius, fine ? 6 : 5, 2, 0, Math.PI * 2, 0, Math.PI * 0.52),
    color: 0xdcdcdc,
    top: 0xffffff,
    at: [0, y, z],
    part: PART.hair,
  });
  if (headwear === 'cap') {
    pieces.push(dome(0.178, 0.985, 0.005), {
      geometry: new THREE.BoxGeometry(0.2, 0.025, 0.15),
      color: 0xd0d0d0,
      at: [0, 1.0, -0.2],
      part: PART.hair,
    });
  } else if (headwear === 'beanie') {
    pieces.push(dome(0.182, 0.98, 0.01), {
      geometry: new THREE.IcosahedronGeometry(0.05, 0),
      color: 0xffffff,
      at: [0, 1.17, 0.01],
      part: PART.hair,
    });
  } else {
    pieces.push({ ...dome(0.18, 0.98, 0.022), turn: [0.28, 0, 0] });
    if (headwear === 'long') {
      pieces.push({
        geometry: new THREE.BoxGeometry(0.28, 0.3, 0.1),
        color: 0xd8d8d8,
        top: 0xffffff,
        at: [0, 0.87, 0.12],
        part: PART.hair,
      });
    }
  }
  return shapeOf(pieces);
}

/** The same person from far off: a few flat faces in the same colors, still able to wave. */
function farPerson(): THREE.BufferGeometry {
  const tube = (top: number, foot: number, height: number, sides: number) =>
    new THREE.CylinderGeometry(top, foot, height, sides, 1, true);
  return shapeOf([
    {
      geometry: tube(0.17, 0.15, 0.42, 4),
      color: 0x6a6a6a,
      top: 0xffffff,
      at: [0, 0.2, 0],
      part: PART.trousers,
    },
    {
      geometry: tube(0.2, 0.18, 0.42, 4),
      color: 0xd6d6d6,
      top: 0xffffff,
      at: [0, 0.6, 0],
      part: PART.shirt,
    },
    {
      geometry: new THREE.OctahedronGeometry(0.19, 0),
      color: 0xffffff,
      at: [0, 0.96, 0],
      part: PART.skin,
    },
    {
      geometry: new THREE.ConeGeometry(0.2, 0.17, 4, 1, true),
      color: 0xffffff,
      at: [0, 1.09, 0.02],
      part: PART.hair,
    },
    ...[-1, 1].map((side) => ({
      geometry: tube(0.06, 0.05, 0.42, 3),
      color: 0xffffff,
      at: [side * (SHOULDER.x + 0.035), SHOULDER.y - 0.2, 0] as const,
      part: PART.sleeve,
    })),
  ]);
}

function farPeg(): THREE.BufferGeometry {
  return shapeOf([
    {
      geometry: new THREE.CylinderGeometry(0.13, 0.3, 0.78, 6, 1, true),
      color: 0xd8d8d8,
      top: 0xffffff,
      at: [0, 0.39, 0],
      part: PART.shirt,
    },
    { geometry: new THREE.OctahedronGeometry(0.26, 0), color: 0xd2a672, at: [0, 0.97, 0] },
    {
      geometry: new THREE.ConeGeometry(0.27, 0.22, 6, 1, true),
      color: 0xffffff,
      at: [0, 1.13, 0.02],
      part: PART.hair,
    },
  ]);
}

/** A turned wooden doll: a painted body, a bead head and a painted cap of hair. */
function peg(): THREE.BufferGeometry {
  const profile = [
    [0, 0],
    [0.3, 0],
    [0.27, 0.4],
    [0.17, 0.72],
    [0.12, 0.78],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return shapeOf([
    {
      geometry: new THREE.LatheGeometry(profile, 9),
      color: 0xd8d8d8,
      top: 0xffffff,
      part: PART.shirt,
    },
    {
      geometry: new THREE.CylinderGeometry(0.285, 0.3, 0.07, 9, 1, true),
      color: 0xffffff,
      at: [0, 0.3, 0],
      part: PART.hair,
    },
    {
      geometry: new THREE.SphereGeometry(0.24, 9, 6),
      color: 0xc99c68,
      top: 0xdab07c,
      at: [0, 0.98, 0],
    },
    {
      geometry: new THREE.SphereGeometry(0.254, 9, 3, 0, Math.PI * 2, 0, Math.PI * 0.46),
      color: 0xe0e0e0,
      top: 0xffffff,
      at: [0, 0.99, 0.01],
      turn: [0.25, 0, 0],
      part: PART.hair,
    },
    {
      geometry: new THREE.OctahedronGeometry(0.036, 0),
      color: 0x2a211d,
      at: [-0.085, 1.0, -0.222],
    },
    { geometry: new THREE.OctahedronGeometry(0.036, 0), color: 0x2a211d, at: [0.085, 1.0, -0.222] },
  ]);
}

/** Things to wave, held above the right shoulder. */
const HELD: readonly (() => THREE.BufferGeometry)[] = [
  // A flag on a stick.
  () =>
    shapeOf([
      {
        geometry: new THREE.CylinderGeometry(0.014, 0.014, 0.8, 4),
        color: 0xd9d2c0,
        at: [0.3, 1.2, -0.05],
        part: PART.held,
      },
      {
        geometry: new THREE.BoxGeometry(0.46, 0.3, 0.012),
        color: 0xffffff,
        at: [0.54, 1.44, -0.05],
        part: PART.held + 1,
      },
      {
        geometry: new THREE.BoxGeometry(0.46, 0.1, 0.016),
        color: 0x9a9a9a,
        top: 0xb8b8b8,
        at: [0.54, 1.44, -0.05],
        part: PART.held + 1,
      },
    ]),
  // A balloon on a string.
  () =>
    shapeOf([
      {
        geometry: new THREE.CylinderGeometry(0.006, 0.006, 0.95, 3),
        color: 0xe6e6e6,
        at: [0.28, 1.25, 0],
        part: PART.held,
      },
      {
        geometry: new THREE.SphereGeometry(0.2, 7, 6),
        color: 0xd0d0d0,
        top: 0xffffff,
        at: [0.28, 1.88, 0],
        scale: [1, 1.18, 1],
        part: PART.held + 1,
      },
    ]),
  // A sign held up in both hands.
  () =>
    shapeOf([
      {
        geometry: new THREE.BoxGeometry(0.66, 0.36, 0.02),
        color: 0xf4f1e6,
        at: [0, 1.42, -0.06],
        part: PART.held,
      },
      {
        geometry: new THREE.BoxGeometry(0.5, 0.06, 0.026),
        color: 0xffffff,
        at: [0, 1.49, -0.062],
        part: PART.held + 1,
      },
      {
        geometry: new THREE.BoxGeometry(0.36, 0.06, 0.026),
        color: 0xffffff,
        at: [0, 1.38, -0.062],
        part: PART.held + 1,
      },
    ]),
];

const EXTRAS = [
  { name: 'aSkin', size: 3 },
  { name: 'aHair', size: 3 },
  { name: 'aTrousers', size: 3 },
  { name: 'aMove', size: 4 },
] as const;

const FAN_HEAD = `attribute float part;
attribute vec3 aSkin;
attribute vec3 aHair;
attribute vec3 aTrousers;
attribute vec4 aMove;
uniform float uTime;
`;

const FAN_COLORS = `vColor = color;
#ifdef USE_INSTANCING_COLOR
if ( part > 0.5 && part < 1.5 ) vColor *= instanceColor;
if ( part > 4.5 && part < 5.5 ) vColor *= instanceColor;
if ( part > 7.5 ) vColor *= instanceColor;
#endif
if ( part > 1.5 && part < 2.5 ) vColor *= aSkin;
if ( part > 5.5 && part < 6.5 ) vColor *= aSkin;
if ( part > 2.5 && part < 3.5 ) vColor *= aHair;
if ( part > 3.5 && part < 4.5 ) vColor *= aTrousers;`;

const FAN_MOTION = `#include <begin_vertex>
float beat = max( 0.0, sin( uTime * aMove.y * 6.28318 + aMove.z ) );
if ( part > 4.5 && part < 6.5 ) {
  float side = sign( position.x );
  float lift = aMove.w * ( 0.82 + 0.18 * sin( uTime * 7.0 + aMove.z * 3.0 + side ) ) * ${ARMS_UP.toFixed(2)};
  vec2 arm = vec2( abs( position.x ) - ${SHOULDER.x.toFixed(2)}, position.y - ${SHOULDER.y.toFixed(2)} );
  float c = cos( lift );
  float s = sin( lift );
  transformed.x = side * ( ${SHOULDER.x.toFixed(2)} + arm.x * c - arm.y * s );
  transformed.y = ${SHOULDER.y.toFixed(2)} + arm.x * s + arm.y * c;
}
if ( part > 6.5 ) {
  float wave = sin( uTime * 4.2 + aMove.z * 2.0 ) * 0.22;
  vec2 from = vec2( position.x - 0.24, position.y - 0.85 );
  transformed.x = 0.24 + from.x * cos( wave ) - from.y * sin( wave );
  transformed.y = 0.85 + from.x * sin( wave ) + from.y * cos( wave );
}
transformed.y += aMove.x * beat;`;

function fanMaterial(clock: { value: number }): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clock;
    shader.vertexShader =
      FAN_HEAD +
      shader.vertexShader
        .replace('#include <color_vertex>', FAN_COLORS)
        .replace('#include <begin_vertex>', FAN_MOTION);
  };
  material.customProgramCacheKey = () => 'fans';
  return material;
}

/** Colors, size and movement for one fan, then the fan's copy and maybe something to wave. */
export function createFans(
  spots: readonly FanSpot[],
  random: Rng,
  style: FanStyle = 'people',
): Fans {
  const object = new THREE.Group();
  const clock = { value: 0 };
  const fine = byDetail(true, false);
  const shapes =
    style === 'pegs'
      ? [peg()]
      : (['short', 'long', 'cap', 'beanie'] as const).map((headwear) => person(headwear, fine));
  const copies: Copy[][] = shapes.map(() => []);
  const held: Copy[][] = HELD.map(() => []);
  const color = new THREE.Color();
  const pick = (list: readonly number[]) => list[Math.floor(random() * list.length)];
  const numbers = (hex: number, shade = 1) => {
    color.setHex(hex).multiplyScalar(shade);
    return [color.r, color.g, color.b];
  };
  const share = byDetail(1, LIGHT_SHARE);
  const nearReach = byDetail(...NEAR_REACH);
  for (const spot of spots) {
    if (random() >= share) continue;
    const which = Math.floor(random() * shapes.length);
    const hat = style === 'pegs' || which >= 2;
    const hops = random() < HOP_SHARE;
    const child = random() < CHILD_SHARE;
    const waves = style === 'people' && random() < PROP_SHARE;
    const move = [
      hops ? HOP_HEIGHT * (0.5 + random() * 0.9) : 0,
      HOP_RATE_MIN + random() * HOP_RATE_SPAN,
      random() * Math.PI * 2,
      random() < CHEER_SHARE ? 0.75 + random() * 0.25 : random() * 0.12,
    ];
    const extra = [
      ...numbers(pick(SKIN_COLORS)),
      ...numbers(pick(hat ? HAT_COLORS : HAIR_COLORS)),
      ...numbers(pick(TROUSER_COLORS)),
      ...move,
    ];
    const size = (child ? 0.68 : 0.92) + random() * 0.18;
    const matrix = standing(spot.x, spot.y, spot.z, spot.facing + (random() - 0.5) * 0.5, [
      size * (0.94 + random() * 0.16),
      size,
      size,
    ]);
    copies[which].push({ matrix, tint: new THREE.Color(pick(SHIRT_COLORS)), extra });
    if (waves) {
      held[Math.floor(random() * HELD.length)].push({
        matrix,
        tint: new THREE.Color(pick(HAT_COLORS)),
        extra,
      });
    }
  }
  const material = fanMaterial(clock);
  const options = {
    extras: EXTRAS,
    receiveShadow: true,
    sway: 0.6,
    cell: FAN_CELL,
  };
  shapes.forEach((shape, i) =>
    addCopies(object, shape, material, copies[i], { ...options, reach: nearReach }),
  );
  const far = style === 'pegs' ? farPeg() : farPerson();
  addCopies(object, far, material, copies.flat(), { ...options, from: nearReach });
  held.forEach((list, i) =>
    addCopies(object, HELD[i](), material, list, { ...options, reach: HELD_REACH }),
  );
  // One plain figure casts everyone's shadow.
  const figure = new THREE.CylinderGeometry(0.16, 0.2, 1.1, 4, 1, true).translate(0, 0.55, 0);
  addCopies(object, figure, material, copies.flat(), { shadowOnly: true });
  return {
    object,
    update(time) {
      clock.value = time;
    },
  };
}
