// A street circuit's small props, drawn as instanced copies: palms with a
// curved ringed trunk and feathery fronds, old iron street lamps with hanging
// baskets, clipped trees in stone planters, and café tables under striped
// umbrellas with chairs and cups. Each prop's look comes from its position
// and turn, so the same town is drawn every time.

import * as THREE from 'three';
import type { Prop } from '../../sim/scenery';
import type { HeightField } from '../../sim/terrain';
import { addCopies, standing, type Copy } from './instances';
import { bladeMaterial, shapeMaterial, shapeOf, type ShapePiece } from './shapes';

export type TownPropKind = 'palm' | 'lamp' | 'streetTree' | 'cafe';

const PALM_HEIGHT = 3.4;
const PALM_RINGS = 9;
const PALM_FRONDS = 13;
const LAMP_HEIGHT = 2.6;
const IRON = 0x27303c;
const STONE = 0x9a8f7a;
const UMBRELLA_HEIGHT = 2.2;
const UMBRELLA_RADIUS = 1.3;
const UMBRELLA_PANELS = 8;
const CAFE_CHAIRS = 4;
/** Umbrellas when the track names no awning colors. */
const DEFAULT_UMBRELLA_COLORS = ['#ff5a4e', '#3a7bff', '#2f8f5b'];

/** Color and white stripes along an awning. */
export function stripeMaterial(color: string): THREE.MeshLambertMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  const base = new THREE.Color(color).multiplyScalar(0.82);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#d9d6cc' : `#${base.getHexString()}`;
    ctx.fillRect(i * 32, 0, 32, 32);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(i * 32, 0, 2, 32);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 26, 256, 6);
  return new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(canvas) });
}

/** How far the trunk leans over at a share of its height, units. */
const palmLean = (t: number) => 0.42 * t * t;

function palmTrunk(): THREE.BufferGeometry {
  const pieces: ShapePiece[] = [];
  for (let k = 0; k < PALM_RINGS; k++) {
    const t = k / PALM_RINGS;
    const height = PALM_HEIGHT / PALM_RINGS;
    const wide = 0.2 - t * 0.09 + (k === 0 ? 0.05 : 0);
    pieces.push({
      geometry: new THREE.CylinderGeometry(wide * 1.08, wide * 0.88, height * 1.04, 8, 1, k > 0),
      color: 0x7b5a3c,
      top: 0xa58460,
      at: [palmLean(t), height * (k + 0.5), 0],
      turn: [0, k * 0.4, -0.24 * t],
    });
  }
  for (let k = 0; k < 4; k++) {
    const around = k * 1.7;
    pieces.push({
      geometry: new THREE.IcosahedronGeometry(0.12, 1),
      color: 0x5b3d22,
      top: 0x7a5732,
      at: [palmLean(1) + Math.cos(around) * 0.15, PALM_HEIGHT - 0.14, Math.sin(around) * 0.15],
    });
  }
  return shapeOf(pieces);
}

/** All of a palm's fronds: folded along the rib, narrowing and drooping toward the tip, with a saw-toothed edge. */
function palmFronds(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const dark = new THREE.Color(0x2c6b35);
  const light = new THREE.Color(0x7fb04c);
  const color = new THREE.Color();
  const steps = 7;
  for (let k = 0; k < PALM_FRONDS; k++) {
    const around = (k / PALM_FRONDS) * Math.PI * 2 + (k % 3) * 0.13;
    const lift = k % 2 ? 0.75 : 0.3;
    const reach = k % 2 ? 1.75 : 2.05;
    const cos = Math.cos(around);
    const sin = Math.sin(around);
    // The rib: out and up a little, then over and down.
    const rib = (t: number) => {
      const out = reach * (t - t * t * t * 0.16);
      const y = PALM_HEIGHT + 0.02 + lift * t - (lift + 0.95) * t * t;
      return { out, y };
    };
    const push = (t: number, side: number, wide: number, shade: number) => {
      const { out, y } = rib(t);
      positions.push(
        palmLean(1) + cos * out - sin * side * wide,
        y - Math.abs(side) * wide * 0.55,
        sin * out + cos * side * wide,
      );
      color.copy(dark).lerp(light, shade);
      colors.push(color.r, color.g, color.b);
      const n = new THREE.Vector3(
        -sin * side * 0.5 + cos * t * 0.5,
        0.8,
        cos * side * 0.5 + sin * t * 0.5,
      ).normalize();
      normals.push(n.x, n.y, n.z);
    };
    for (let s = 0; s < steps; s++) {
      const a = s / steps;
      const b = (s + 1) / steps;
      const wide = 0.42 * Math.sin(Math.PI * Math.min(1, 0.18 + a * 0.8));
      for (const side of [-1, 1]) {
        // One leaflet group: broad at the rib, swept toward the tip.
        push(a, 0, 0, 0.35);
        push(b, 0, 0, 0.5);
        push(Math.min(1, b + 0.05), side, wide, 0.95 - a * 0.3);
        push(a, 0, 0, 0.15);
        push(Math.min(1, b + 0.05), side, wide, 0.8);
        push(a + 0.07, side, wide * 0.86, 0.55);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function lampPost(): THREE.BufferGeometry {
  const pieces: ShapePiece[] = [
    { geometry: new THREE.CylinderGeometry(0.2, 0.26, 0.16, 8), color: IRON, at: [0, 0.08, 0] },
    {
      geometry: new THREE.CylinderGeometry(0.09, 0.16, 0.5, 8),
      color: IRON,
      top: 0x3c4756,
      at: [0, 0.4, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.045, 0.06, LAMP_HEIGHT - 0.6, 6),
      color: IRON,
      top: 0x3c4756,
      at: [0, 0.6 + (LAMP_HEIGHT - 0.6) / 2, 0],
    },
    {
      geometry: new THREE.TorusGeometry(0.09, 0.025, 4, 8),
      color: 0xb98f3c,
      at: [0, 0.68, 0],
      turn: [Math.PI / 2, 0, 0],
    },
    {
      geometry: new THREE.TorusGeometry(0.07, 0.02, 4, 8),
      color: 0xb98f3c,
      at: [0, LAMP_HEIGHT - 0.55, 0],
      turn: [Math.PI / 2, 0, 0],
    },
    {
      geometry: new THREE.BoxGeometry(1.1, 0.045, 0.045),
      color: IRON,
      at: [0, LAMP_HEIGHT - 0.36, 0],
    },
    {
      geometry: new THREE.ConeGeometry(0.05, 0.2, 6),
      color: 0xb98f3c,
      at: [0, LAMP_HEIGHT + 0.08, 0],
    },
  ];
  for (const side of [-1, 1]) {
    pieces.push(
      {
        geometry: new THREE.TorusGeometry(0.2, 0.02, 4, 8, Math.PI),
        color: IRON,
        at: [side * 0.28, LAMP_HEIGHT - 0.58, 0],
        turn: [0, 0, Math.PI],
      },
      {
        geometry: new THREE.CylinderGeometry(0.05, 0.08, 0.1, 6),
        color: IRON,
        at: [side * 0.52, LAMP_HEIGHT - 0.28, 0],
      },
      {
        geometry: new THREE.ConeGeometry(0.2, 0.12, 8),
        color: IRON,
        at: [side * 0.52, LAMP_HEIGHT + 0.16, 0],
      },
      // Hanging baskets.
      {
        geometry: new THREE.CylinderGeometry(0.17, 0.09, 0.14, 7),
        color: 0x6b4a2b,
        at: [side * 0.42, LAMP_HEIGHT - 0.72, 0],
      },
      {
        geometry: new THREE.IcosahedronGeometry(0.21, 0),
        color: 0x3f7a3a,
        top: 0x74a84a,
        at: [side * 0.42, LAMP_HEIGHT - 0.62, 0],
        scale: [1, 0.7, 1],
      },
    );
    for (let k = 0; k < 6; k++) {
      const around = k * 1.05;
      pieces.push({
        geometry: new THREE.TetrahedronGeometry(0.06),
        color: k % 2 ? 0xd8486a : 0xe0b32c,
        at: [
          side * 0.42 + Math.cos(around) * 0.18,
          LAMP_HEIGHT - 0.6 + (k % 3) * 0.04,
          Math.sin(around) * 0.18,
        ],
      });
    }
  }
  return shapeOf(pieces);
}

const lampGlobes = () =>
  shapeOf(
    [-1, 1].map((side) => ({
      geometry: new THREE.SphereGeometry(0.15, 9, 7),
      color: 0xffffff,
      at: [side * 0.52, LAMP_HEIGHT - 0.08, 0] as const,
    })),
  );

function planterTree(): THREE.BufferGeometry {
  const pieces: ShapePiece[] = [
    {
      geometry: new THREE.BoxGeometry(0.92, 0.36, 0.92),
      color: 0x7d735f,
      top: STONE,
      at: [0, 0.18, 0],
    },
    { geometry: new THREE.BoxGeometry(1.02, 0.1, 1.02), color: 0xb0a48c, at: [0, 0.4, 0] },
    { geometry: new THREE.BoxGeometry(0.84, 0.04, 0.84), color: 0x4a3522, at: [0, 0.45, 0] },
    {
      geometry: new THREE.CylinderGeometry(0.06, 0.1, 1.5, 6),
      color: 0x6d4b33,
      top: 0x8a6646,
      at: [0, 1.15, 0],
    },
    {
      geometry: new THREE.IcosahedronGeometry(0.86, 1),
      color: 0x2f6b36,
      top: 0x7db24f,
      at: [0, 2.3, 0],
      rough: 0.08,
    },
  ];
  for (let k = 0; k < 6; k++) {
    const around = k * 1.05;
    pieces.push(
      {
        geometry: new THREE.IcosahedronGeometry(0.36 + (k % 3) * 0.06, 0),
        color: 0x33713a,
        top: 0x86b651,
        at: [Math.cos(around) * 0.56, 2.05 + (k % 3) * 0.28, Math.sin(around) * 0.56],
        rough: 0.05,
      },
      {
        geometry: new THREE.IcosahedronGeometry(0.13, 0),
        color: 0x3f7a3a,
        top: [0xd8486a, 0xe6e0d2, 0xe0b32c][k % 3],
        at: [Math.cos(around) * 0.3, 0.52, Math.sin(around) * 0.3],
      },
    );
  }
  return shapeOf(pieces);
}

function cafeTable(color: string): THREE.BufferGeometry {
  const cloth = new THREE.Color(color).multiplyScalar(0.82);
  const deep = cloth.clone().multiplyScalar(0.82);
  const pieces: ShapePiece[] = [
    {
      geometry: new THREE.CylinderGeometry(0.3, 0.34, 0.08, 10),
      color: 0x6b6f78,
      at: [0, 0.04, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.035, 0.035, 2.5, 6),
      color: 0xb9b3a4,
      at: [0, 1.25, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.5, 0.5, 0.05, 14),
      color: 0xb7b3a8,
      top: 0xc8c4b8,
      at: [0, 0.75, 0],
    },
    { geometry: new THREE.ConeGeometry(0.05, 0.14, 6), color: 0xb98f3c, at: [0, 2.56, 0] },
  ];
  // The umbrella: panels in turn colored and white, each with a hanging flap.
  for (let k = 0; k < UMBRELLA_PANELS; k++) {
    const a = (k / UMBRELLA_PANELS) * Math.PI * 2;
    const step = (Math.PI * 2) / UMBRELLA_PANELS;
    const white = k % 2 === 1;
    pieces.push(
      {
        geometry: new THREE.ConeGeometry(UMBRELLA_RADIUS, 0.55, 1, 1, false, a, step),
        color: white ? 0xc9c5ba : deep,
        top: white ? 0xd8d4c8 : cloth,
        at: [0, UMBRELLA_HEIGHT, 0],
      },
      {
        geometry: new THREE.CylinderGeometry(
          UMBRELLA_RADIUS,
          UMBRELLA_RADIUS * 1.02,
          0.16,
          1,
          1,
          true,
          a,
          step,
        ),
        color: white ? 0xc2beb2 : deep,
        at: [0, UMBRELLA_HEIGHT - 0.34, 0],
      },
    );
  }
  for (let k = 0; k < CAFE_CHAIRS; k++) {
    const around = (k / CAFE_CHAIRS) * Math.PI * 2 + 0.4;
    const [sin, cos] = [Math.sin(around), Math.cos(around)];
    const x = sin * 0.86;
    const z = cos * 0.86;
    pieces.push(
      {
        geometry: new THREE.BoxGeometry(0.42, 0.05, 0.4),
        color: 0xa9783f,
        top: 0xc49352,
        at: [x, 0.45, z],
        turn: [0, around, 0],
      },
      {
        geometry: new THREE.BoxGeometry(0.42, 0.34, 0.04),
        color: 0xa9783f,
        top: 0xc49352,
        at: [x + sin * 0.2, 0.78, z + cos * 0.2],
        turn: [0, around, 0],
      },
    );
    for (const u of [-0.17, 0.17]) {
      for (const v of [-0.16, 0.18]) {
        pieces.push({
          geometry: new THREE.BoxGeometry(0.035, v > 0 ? 0.95 : 0.45, 0.035),
          color: 0x3a3f4b,
          at: [x + cos * u + sin * v, v > 0 ? 0.47 : 0.22, z - sin * u + cos * v],
        });
      }
    }
    pieces.push({
      geometry: new THREE.CylinderGeometry(0.05, 0.04, 0.09, 6),
      color: [0xd8d4c8, 0xc23a2c, 0xe0a33c, 0xd8d4c8][k],
      at: [sin * 0.3, 0.82, cos * 0.3],
    });
  }
  return shapeOf(pieces);
}

/** Adds every palm, lamp, planter tree and café of a street circuit. */
export function addTownProps(
  scene: THREE.Scene,
  props: readonly (Prop & { kind: TownPropKind })[],
  ground: HeightField,
  umbrellaColors: readonly string[] = DEFAULT_UMBRELLA_COLORS,
): void {
  const copies = (kind: TownPropKind): Copy[] =>
    props
      .filter((prop) => prop.kind === kind)
      .map(({ at, turn }) => {
        const wobble = Math.abs(Math.sin(at.x * 12.9898 + at.z * 78.233) * 43758.5453) % 1;
        const size =
          kind === 'palm' ? 0.92 + wobble * 0.3 : kind === 'streetTree' ? 0.92 + wobble * 0.16 : 1;
        const shade = 0.9 + wobble * 0.2;
        return {
          matrix: standing(at.x, ground(at.x, at.z), at.z, turn, size),
          tint:
            kind === 'streetTree' || kind === 'palm'
              ? new THREE.Color(shade, shade, shade)
              : undefined,
        };
      });
  const options = { castShadow: true, receiveShadow: true };
  const material = shapeMaterial();
  const palms = copies('palm');
  addCopies(scene, palmTrunk(), material, palms, options);
  addCopies(scene, palmFronds(), bladeMaterial(), palms, options);
  const lamps = copies('lamp');
  addCopies(scene, lampPost(), material, lamps, options);
  addCopies(
    scene,
    lampGlobes(),
    new THREE.MeshLambertMaterial({ color: 0xfff1b8, emissive: 0x8a7428 }),
    lamps,
  );
  addCopies(scene, planterTree(), material, copies('streetTree'), options);
  const cafes = copies('cafe');
  umbrellaColors.forEach((color, i) => {
    const own = cafes.filter((_, k) => k % umbrellaColors.length === i);
    if (own.length > 0) addCopies(scene, cafeTable(color), material, own, options);
  });
}
