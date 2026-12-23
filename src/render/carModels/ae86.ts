// Toyota AE86 Sprinter Trueno: a small, boxy, wedge-nosed hatchback. Square
// pop-up headlights standing up on the hood, a black bumper and lower band
// (the two-tone "panda" look comes from the accent color), an upright
// glasshouse with a long sloping hatch, and a full-width band of taillights.
// Plain six-spoke rims in round wheel openings.

import * as THREE from 'three';
import type { CarPaint } from '../../sim/carStats';
import {
  addBox,
  addLoft,
  addMesh,
  addRoundel,
  addWheels,
  carMaterials,
  type Axle,
  type CarModel,
  type LoftSection,
  type WheelArch,
} from './parts';

/** A boxy body cross-section: half-width, shoulder height and top height. */
function section(z: number, halfWidth: number, shoulder: number, top: number): LoftSection {
  return {
    z,
    outline: [
      [halfWidth - 0.03, 0.1],
      [halfWidth, 0.16],
      [halfWidth, shoulder - 0.04],
      [halfWidth - 0.02, shoulder],
      [halfWidth - 0.1, shoulder + (top - shoulder) * 0.7],
      [halfWidth - 0.25, top - 0.003],
      [0, top],
    ],
  };
}

const HALF_WIDTH = 0.57;

/** Lower body, nose to tail: a hood sloping evenly down from the cowl to the nose, a high beltline and a square tail. */
const BODY: readonly LoftSection[] = [
  section(0.27, HALF_WIDTH - 0.06, 0.4, 0.4), // nose
  section(0.2, HALF_WIDTH - 0.02, 0.43, 0.425),
  section(0.05, HALF_WIDTH, 0.452, 0.445),
  section(-0.36, HALF_WIDTH, 0.474, 0.468),
  section(-0.75, HALF_WIDTH, 0.49, 0.483), // cowl
  section(-1.4, HALF_WIDTH, 0.49, 0.48),
  section(-1.85, HALF_WIDTH, 0.5, 0.49),
  section(-2.05, HALF_WIDTH - 0.01, 0.5, 0.49),
  section(-2.12, HALF_WIDTH - 0.04, 0.42, 0.42), // tail
];

/** Glasshouse: an upright windshield, door glass, then the hatch glass sloping down to the tail. */
const GLASS: readonly LoftSection[] = [
  {
    z: -0.48,
    outline: [
      [0.53, 0.4875],
      [0.51, 0.4895],
      [0.42, 0.4905],
      [0, 0.4915],
    ],
  },
  {
    z: -0.88,
    outline: [
      [0.54, 0.4925],
      [0.5, 0.6625],
      [0.42, 0.7925],
      [0, 0.8025],
    ],
  },
  {
    z: -1.6,
    outline: [
      [0.54, 0.4975],
      [0.5, 0.6625],
      [0.42, 0.7925],
      [0, 0.8025],
    ],
  },
];
const ROOF: readonly LoftSection[] = [
  {
    z: -0.86,
    outline: [
      [0.42, 0.785],
      [0.42, 0.805],
      [0, 0.818],
    ],
  },
  {
    z: -1.62,
    outline: [
      [0.42, 0.785],
      [0.42, 0.805],
      [0, 0.815],
    ],
  },
];
const ROOF_TOP = 0.818;
/** Hatch: body-colored rear pillars sloping from the roof down to the tail, with the rear window set into it. */
const HATCH_TOP = 0.81;
const HATCH_END = 0.512;
const HATCH: readonly LoftSection[] = [
  {
    z: -1.6,
    outline: [
      [0.55, 0.495],
      [0.51, 0.66],
      [0.43, 0.79],
      [0, HATCH_TOP],
    ],
  },
  {
    z: -2.02,
    outline: [
      [0.55, 0.5],
      [0.53, 0.505],
      [0.43, 0.51],
      [0, HATCH_END],
    ],
  },
];
const hatchY = (z: number) => HATCH_TOP + ((z + 1.6) / 0.42) * (HATCH_TOP - HATCH_END);
const REAR_WINDOW: readonly LoftSection[] = [
  {
    z: -1.65,
    outline: [
      [0.36, hatchY(-1.65) + 0.002],
      [0, hatchY(-1.65) + 0.006],
    ],
  },
  {
    z: -1.96,
    outline: [
      [0.38, hatchY(-1.96) + 0.002],
      [0, hatchY(-1.96) + 0.006],
    ],
  },
];

const AXLES: readonly Axle[] = [
  { halfTrack: 0.47, z: -0.36, radius: 0.21, width: 0.19 },
  { halfTrack: 0.47, z: -1.78, radius: 0.21, width: 0.19 },
];
const RIMS = { size: 0.7, spokes: 6, spokeWidth: 0.2 };
const ARCHES: readonly WheelArch[] = [
  { z: -0.36, y: 0.21, radius: 0.225 },
  { z: -1.78, y: 0.21, radius: 0.225 },
];

/** Where the side band runs, front to back, leaving a gap at each wheel opening. */
const ARCH_GAP = 0.24;
const BAND_SPANS: readonly (readonly [number, number])[] = [
  [0.27, ARCHES[0].z + ARCH_GAP],
  [ARCHES[0].z - ARCH_GAP, ARCHES[1].z + ARCH_GAP],
  [ARCHES[1].z - ARCH_GAP, -2.12],
];

/** Pop-up headlight wedge: its front face and height, and how far its top slopes back. */
const POPUP_FRONT = 0.07;
const POPUP_BASE = 0.43;
const POPUP_HEIGHT = 0.1;
const POPUP_LENGTH = 0.26;
const POPUP_WIDTH = 0.2;
function popupGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape([
    new THREE.Vector2(POPUP_FRONT, POPUP_BASE),
    new THREE.Vector2(POPUP_FRONT, POPUP_BASE + POPUP_HEIGHT),
    new THREE.Vector2(POPUP_FRONT - POPUP_LENGTH, POPUP_BASE + 0.012),
    new THREE.Vector2(POPUP_FRONT - POPUP_LENGTH, POPUP_BASE),
  ]);
  return new THREE.ExtrudeGeometry(shape, { depth: POPUP_WIDTH, bevelEnabled: false })
    .rotateY(-Math.PI / 2)
    .translate(POPUP_WIDTH / 2, 0, 0);
}

export function createAe86Model(paint: CarPaint): CarModel {
  const root = new THREE.Group();
  const m = carMaterials(paint);
  const amber = new THREE.MeshBasicMaterial({ color: 0xff9a2e });

  addLoft(root, m.body, BODY, { arches: ARCHES });
  addLoft(root, m.glass, GLASS);
  addLoft(root, m.body, ROOF);
  addLoft(root, m.body, HATCH);
  addLoft(root, m.glass, REAR_WINDOW);

  // Nose: the accent bumper, and above it a black band across the whole front
  // with horizontal grille slats in the middle and the lamps at each end.
  addBox(root, m.accent, [1.08, 0.09, 0.06], [0, 0.165, 0.275]);
  addBox(root, m.black, [1.02, 0.09, 0.03], [0, 0.262, 0.28]);
  const slat = new THREE.MeshPhongMaterial({ color: 0x4a4e58, shininess: 40 });
  for (const y of [0.238, 0.256, 0.274, 0.292]) {
    addBox(root, slat, [0.5, 0.008, 0.012], [0, y, 0.297]).castShadow = false;
  }
  for (const side of [-1, 1]) {
    // A clear lamp at the outer end, an amber one beside it, and an amber marker round the corner.
    addBox(root, m.headlight, [0.12, 0.05, 0.012], [side * 0.43, 0.262, 0.297]).castShadow = false;
    addBox(root, amber, [0.08, 0.05, 0.012], [side * 0.32, 0.262, 0.297]).castShadow = false;
    addBox(root, amber, [0.015, 0.04, 0.07], [side * 0.525, 0.33, 0.22]).castShadow = false;

    // Pop-up headlight, raised: a body-colored wedge on the hood, upright at the
    // front with a rectangular lamp, its top sloping back down into the hood.
    addMesh(root, popupGeometry(), m.body, side * 0.33, 0, 0);
    addBox(root, m.black, [0.18, 0.075, 0.02], [side * 0.33, POPUP_BASE + POPUP_HEIGHT / 2, 0.073]);
    addBox(
      root,
      m.headlight,
      [0.14, 0.05, 0.02],
      [side * 0.33, POPUP_BASE + POPUP_HEIGHT / 2, 0.081],
    ).castShadow = false;

    // Two-tone: the accent band low along each side, with a thin stripe above it.
    for (const [front, back] of BAND_SPANS) {
      const z = (front + back) / 2;
      const length = front - back;
      addBox(root, m.accent, [0.02, 0.11, length], [side * (HALF_WIDTH + 0.002), 0.2, z]);
      addBox(root, m.accent, [0.02, 0.015, length], [side * (HALF_WIDTH + 0.002), 0.285, z]);
    }

    // Door handle and mirror.
    addBox(root, m.black, [0.02, 0.02, 0.07], [side * (HALF_WIDTH + 0.004), 0.42, -1.12]);
    const mirror = addBox(root, m.black, [0.08, 0.05, 0.08], [side * 0.56, 0.54, -0.54]);
    mirror.rotation.y = side * -0.3;

    // Rear: a band of taillights across each side of the tail.
    addBox(root, m.taillight, [0.3, 0.07, 0.03], [side * 0.3, 0.4, -2.115]).castShadow = false;
    addBox(root, amber, [0.08, 0.07, 0.03], [side * 0.5, 0.4, -2.11]).castShadow = false;
  }
  addBox(root, m.black, [0.3, 0.07, 0.03], [0, 0.4, -2.12]); // center garnish
  addBox(root, m.accent, [1.06, 0.1, 0.06], [0, 0.18, -2.12]); // rear bumper
  // A small lip spoiler at the top of the hatch.
  const spoiler = addBox(root, m.body, [0.84, 0.025, 0.1], [0, 0.522, -2.02]);
  spoiler.rotation.x = -0.15;

  addRoundel(root, paint.number, paint.accent, 0.16, ROOF_TOP + 0.004, -1.24);
  return { root, wheels: addWheels(root, AXLES, RIMS), centerZ: -0.93 };
}
