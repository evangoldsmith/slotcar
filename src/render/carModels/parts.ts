// Shared building blocks for the car models: paint, extruded side profiles,
// lofted bodies, wheels, the race-number roundel and small boxes. Every model's origin is
// its front guide pin, it faces +z, and its body extends back along -z.

import * as THREE from 'three';
import type { CarPaint } from '../../sim/carStats';
import { flatMaterial } from '../materials';

/** A side-view outline as (z, y) points: z along the car (front is +z), y up. */
export type Profile = readonly (readonly [number, number])[];

export interface CarModel {
  readonly root: THREE.Group;
  /** Wheel groups with their radius; they spin around x as the car drives. */
  readonly wheels: readonly { readonly mesh: THREE.Group; readonly radius: number }[];
  /** Middle of the car along z, for centering it on the garage turntable. */
  readonly centerZ: number;
}

export interface CarMaterials {
  body: THREE.Material;
  accent: THREE.Material;
  glass: THREE.Material;
  black: THREE.Material;
  chrome: THREE.Material;
  headlight: THREE.Material;
  taillight: THREE.Material;
}

const PAINT_SHININESS = 80;
const GLASS_COLOR = 0x23344d;
const GLASS_SHININESS = 120;
const TRIM_BLACK = 0x22242a;
const CHROME_COLOR = 0xd9dde3;
const HEADLIGHT_COLOR = 0xfff6d8;
const TAILLIGHT_COLOR = 0xff2a2a;
const TYRE_COLOR = 0x22242a;
const HUB_COLOR = 0xe8e8e8;
const ROUNDEL_SEGMENTS = 20;

export function paintMaterial(color: THREE.ColorRepresentation): THREE.MeshPhongMaterial {
  return new THREE.MeshPhongMaterial({ color, shininess: PAINT_SHININESS, flatShading: true });
}

export function carMaterials(paint: CarPaint): CarMaterials {
  return {
    body: paintMaterial(paint.body),
    accent: paintMaterial(paint.accent),
    glass: new THREE.MeshPhongMaterial({
      color: GLASS_COLOR,
      shininess: GLASS_SHININESS,
      flatShading: true,
    }),
    black: flatMaterial(TRIM_BLACK),
    chrome: new THREE.MeshPhongMaterial({ color: CHROME_COLOR, shininess: 100 }),
    headlight: new THREE.MeshBasicMaterial({ color: HEADLIGHT_COLOR }),
    taillight: new THREE.MeshBasicMaterial({ color: TAILLIGHT_COLOR }),
  };
}

/** Adds a mesh to `parent` at (x, y, z), casting a shadow. */
export function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A box of size (width, height, length) centered at (x, y, z). */
export function addBox(
  parent: THREE.Object3D,
  material: THREE.Material,
  [width, height, length]: readonly [number, number, number],
  [x, y, z]: readonly [number, number, number],
): THREE.Mesh {
  return addMesh(parent, new THREE.BoxGeometry(width, height, length), material, x, y, z);
}

/** A side profile extruded across the car to `width`, centered on x = 0. */
export function addProfile(
  parent: THREE.Object3D,
  material: THREE.Material,
  profile: Profile,
  width: number,
): THREE.Mesh {
  const shape = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(z, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  // Shape x becomes the car's z, the extrusion becomes its width along x.
  geometry.rotateY(-Math.PI / 2).translate(width / 2, 0, 0);
  return addMesh(parent, geometry, material, 0, 0, 0);
}

/**
 * One cross-section of a lofted body: its z, and the right half of its
 * outline as (x, y) points from the lowest outer corner up to the top center
 * (x = 0). Every section of one loft needs the same number of points.
 */
export interface LoftSection {
  z: number;
  outline: readonly (readonly [number, number])[];
}

/** A round wheel opening in the side of a body: the axle's z, the wheel center's height, and the opening's radius. */
export interface WheelArch {
  z: number;
  y: number;
  radius: number;
}

export interface LoftOptions {
  /** Wheel openings cut through the body's sides, on both sides of the car. */
  arches?: readonly WheelArch[];
}

/** The inside of a body with wheel openings: dark, so an opening reads as a wheel well. */
const WHEEL_WELL_COLOR = 0x17181c;
/** How far above the lowest sill point the floor pan sits. */
const FLOOR_PAN_RISE = 0.01;
/** Arches only remove side-facing panels this far out from the center line, never the hood or roof. */
const ARCH_MIN_X = 0.3;
/** A panel counts as side-facing when its normal points at least this much sideways. */
const ARCH_SIDE_NORMAL = 0.55;
/** Beside an arch, sections are re-sampled at most this far apart and outline segments split in five, so the cut edge is smooth. */
const ARCH_SECTION_STEP = 0.02;
const ARCH_OUTLINE_SPLITS = 5;

/**
 * Extra sections in between the given ones where there is an arch, and extra
 * points along the parts of the outline an arch can reach, all on straight lines.
 */
function refineSections(
  sections: readonly LoftSection[],
  arches: readonly WheelArch[],
): LoftSection[] {
  const lerp = (a: LoftSection, b: LoftSection, t: number): LoftSection => ({
    z: a.z + (b.z - a.z) * t,
    outline: a.outline.map(([x, y], i) => [
      x + (b.outline[i][0] - x) * t,
      y + (b.outline[i][1] - y) * t,
    ]),
  });
  const besideArch = (z: number) =>
    arches.some((arch) => Math.abs(z - arch.z) < arch.radius + 2 * ARCH_SECTION_STEP);
  const archTop = Math.max(...arches.map((arch) => arch.y + arch.radius));
  /** Whether an arch can reach the stretch of outline that ends at point `i`, anywhere on the car. */
  const withinReach = sections[0].outline.map(
    (_, i) =>
      i > 0 &&
      sections.some(({ outline }) => {
        const [[x0, y0], [x1, y1]] = [outline[i - 1], outline[i]];
        return Math.max(x0, x1) >= ARCH_MIN_X && Math.min(y0, y1) <= archTop;
      }),
  );
  const dense: LoftSection[] = [];
  sections.forEach((section, s) => {
    if (s > 0) {
      const previous = sections[s - 1];
      const steps = Math.max(1, Math.ceil(Math.abs(section.z - previous.z) / ARCH_SECTION_STEP));
      for (let k = 1; k < steps; k++) {
        const added = lerp(previous, section, k / steps);
        if (besideArch(added.z)) dense.push(added);
      }
    }
    dense.push(section);
  });
  return dense.map((section) => {
    const outline: [number, number][] = [];
    section.outline.forEach(([x, y], i) => {
      if (withinReach[i]) {
        const [px, py] = section.outline[i - 1];
        for (let k = 1; k < ARCH_OUTLINE_SPLITS; k++) {
          const t = k / ARCH_OUTLINE_SPLITS;
          outline.push([px + (x - px) * t, py + (y - py) * t]);
        }
      }
      outline.push([x, y]);
    });
    return { z: section.z, outline };
  });
}

/** The triangles of a lofted shell; see addLoft. */
function shellGeometry(
  givenSections: readonly LoftSection[],
  arches: readonly WheelArch[] = [],
): THREE.BufferGeometry {
  const sections = arches.length > 0 ? refineSections(givenSections, arches) : givenSections;
  const count = sections[0].outline.length;
  for (const section of sections) {
    if (section.outline.length !== count) throw new Error('Loft sections differ in point count');
  }
  // Full ring per section: right half bottom-to-top, then the left half back down.
  const ring = (section: LoftSection): THREE.Vector3[] => {
    const right = section.outline.map(([x, y]) => new THREE.Vector3(x, y, section.z));
    const left = section.outline
      .slice(0, -1)
      .reverse()
      .map(([x, y]) => new THREE.Vector3(-x, y, section.z));
    return [...right, ...left];
  };
  const rings = sections.map(ring);
  const normal = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) =>
    new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
  const positions: number[] = [];
  /** The arch a point sits inside, if any (judged in the side view, z and y). */
  const archAround = (v: THREE.Vector3): WheelArch | undefined =>
    arches.find((arch) => Math.hypot(v.z - arch.z, v.y - arch.y) < arch.radius);
  /** Slides a point straight out from the arch's center onto its rim. */
  const toRim = (v: THREE.Vector3): THREE.Vector3 => {
    const arch = archAround(v);
    if (!arch) return v;
    const scale = arch.radius / Math.max(1e-6, Math.hypot(v.z - arch.z, v.y - arch.y));
    return new THREE.Vector3(v.x, arch.y + (v.y - arch.y) * scale, arch.z + (v.z - arch.z) * scale);
  };
  const triangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const sideFacing =
      arches.length > 0 &&
      Math.abs(a.x + b.x + c.x) / 3 >= ARCH_MIN_X &&
      Math.abs(normal(a, b, c).x) >= ARCH_SIDE_NORMAL;
    if (sideFacing) {
      // Side panels wholly inside an opening are left out; ones across its edge
      // have their inner corners moved onto the rim, so the opening is a clean circle.
      const inside = [a, b, c].filter((v) => archAround(v)).length;
      if (inside === 3) return;
      if (inside > 0) [a, b, c] = [toRim(a), toRim(b), toRim(c)];
    }
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let s = 0; s + 1 < rings.length; s++) {
    const front = rings[s];
    const back = rings[s + 1];
    for (let i = 0; i + 1 < front.length; i++) {
      // Each panel is a quad that may bend. Split it along the diagonal whose two halves
      // face most nearly the same way, so a bent panel never folds a triangle inside out.
      // Wound so the outside faces outward (front is +z, outline goes up the right side).
      const [a, b, c, d] = [front[i], back[i], back[i + 1], front[i + 1]];
      const alongAC = normal(a, b, c).dot(normal(a, c, d));
      const alongBD = normal(a, b, d).dot(normal(b, c, d));
      if (alongAC >= alongBD) {
        triangle(a, b, c);
        triangle(a, c, d);
      } else {
        triangle(a, b, d);
        triangle(b, c, d);
      }
    }
  }
  // Caps: fans from the bottom center of the first and last rings.
  const cap = (points: THREE.Vector3[], facingFront: boolean) => {
    const bottom = Math.min(...points.map((p) => p.y));
    const center = new THREE.Vector3(0, bottom, points[0].z);
    for (let i = 0; i + 1 < points.length; i++) {
      if (facingFront) triangle(center, points[i], points[i + 1]);
      else triangle(center, points[i + 1], points[i]);
    }
  };
  cap(rings[0], true);
  cap(rings[rings.length - 1], false);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A shell joined through the cross-sections, mirrored to both sides, with
 * flat caps at the first and last section. It is open underneath. Sections
 * go from front to back. Flat-shaded, it reads as a faceted low-poly panel.
 * With `arches`, the side panels inside each wheel opening are left out and
 * the inside of the shell is drawn dark, so each opening shows a wheel well.
 */
export function addLoft(
  parent: THREE.Object3D,
  material: THREE.Material,
  givenSections: readonly LoftSection[],
  { arches = [] }: LoftOptions = {},
): THREE.Mesh {
  const shell = addMesh(parent, shellGeometry(givenSections, arches), material, 0, 0, 0);
  if (arches.length > 0) {
    const dark = flatMaterial(WHEEL_WELL_COLOR, { side: THREE.DoubleSide });
    // The dark inside is pushed back in the depth test, so wherever the paint
    // and the inside lie at the same depth (fine creases in the panels), the
    // paint always wins instead of the two flickering.
    const inside = flatMaterial(WHEEL_WELL_COLOR, {
      side: THREE.BackSide,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });
    // Seen only through the openings, so it needs neither them nor the fine panels.
    shell.add(new THREE.Mesh(shellGeometry(givenSections), inside));
    // A floor pan just above the sills, so an opening never shows the ground through the car.
    const sillX = Math.min(...givenSections.map((section) => section.outline[0][0]));
    const sillY = Math.min(...givenSections.map((section) => section.outline[0][1]));
    const front = givenSections[0].z;
    const back = givenSections[givenSections.length - 1].z;
    const pan = new THREE.Mesh(new THREE.PlaneGeometry(2 * sillX, front - back), dark);
    pan.rotation.x = -Math.PI / 2;
    pan.position.set(0, sillY + FLOOR_PAN_RISE, (front + back) / 2);
    shell.add(pan);
  }
  return shell;
}

/** One axle: half the distance between the wheels, its z, wheel radius and tyre width. */
export interface Axle {
  halfTrack: number;
  z: number;
  radius: number;
  width: number;
}

/** Silver multi-spoke rims for the sportier cars; without them a wheel has a plain hub. */
export interface RimStyle {
  /** Rim radius as a share of the tyre radius. */
  size: number;
  spokes: number;
  /** Rim color; silver when left out. */
  color?: number;
  /** Spoke width as a share of the rim radius; 0.22 when left out. */
  spokeWidth?: number;
}

const RIM_COLOR = 0xc9ccd2;
const RIM_DISH_COLOR = 0x4a4d55;

export function addWheels(
  root: THREE.Group,
  axles: readonly Axle[],
  rim?: RimStyle,
): CarModel['wheels'] {
  const tyre = flatMaterial(TYRE_COLOR);
  const hub = flatMaterial(HUB_COLOR);
  const rimMaterial = new THREE.MeshPhongMaterial({
    color: rim?.color ?? RIM_COLOR,
    shininess: 90,
  });
  const dish = flatMaterial(RIM_DISH_COLOR);
  const wheels: { mesh: THREE.Group; radius: number }[] = [];
  for (const { halfTrack, z, radius, width } of axles) {
    for (const side of [-1, 1]) {
      const wheel = new THREE.Group();
      wheel.position.set(side * halfTrack, radius, z);
      const tyreMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, width, 12).rotateZ(Math.PI / 2),
        tyre,
      );
      tyreMesh.castShadow = true;
      wheel.add(tyreMesh);
      if (rim) addRim(wheel, radius * rim.size, width, rim, rimMaterial, dish);
      else {
        const hubMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width + 0.02, 6).rotateZ(
            Math.PI / 2,
          ),
          hub,
        );
        wheel.add(hubMesh);
      }
      root.add(wheel);
      wheels.push({ mesh: wheel, radius });
    }
  }
  return wheels;
}

/** A dark dish with a silver lip, spokes and center cap, on both faces of the wheel. */
function addRim(
  wheel: THREE.Group,
  radius: number,
  tyreWidth: number,
  { spokes, spokeWidth = 0.22 }: RimStyle,
  silver: THREE.Material,
  dish: THREE.Material,
): void {
  const face = tyreWidth / 2 + 0.006;
  wheel.add(
    new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, tyreWidth + 0.008, 14).rotateZ(Math.PI / 2),
      dish,
    ),
  );
  for (const side of [-1, 1]) {
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.94, radius * 0.08, 4, 16),
      silver,
    );
    lip.rotation.y = Math.PI / 2;
    lip.position.x = side * face;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, 0.02, 8).rotateZ(Math.PI / 2),
      silver,
    );
    cap.position.x = side * face;
    wheel.add(lip, cap);
    for (let i = 0; i < spokes; i++) {
      const angle = (i / spokes) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, radius * 0.95, radius * spokeWidth),
        silver,
      );
      spoke.position.set(
        side * face,
        Math.cos(angle) * radius * 0.47,
        Math.sin(angle) * radius * 0.47,
      );
      spoke.rotation.x = angle;
      wheel.add(spoke);
    }
  }
}

/** White disc with the race number in `cssColor`, drawn on a canvas. */
export function numberTexture(raceNumber: number, cssColor: string): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, 7);
  ctx.fill();
  ctx.fillStyle = cssColor;
  ctx.font = `bold ${raceNumber >= 10 ? 34 : 40}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(raceNumber), 32, 35);
  return new THREE.CanvasTexture(canvas);
}

/** A flat race-number roundel lying on a horizontal surface at height y. */
export function addRoundel(
  root: THREE.Group,
  raceNumber: number,
  cssColor: string,
  radius: number,
  y: number,
  z: number,
): void {
  const roundel = new THREE.Mesh(
    new THREE.CircleGeometry(radius, ROUNDEL_SEGMENTS),
    new THREE.MeshBasicMaterial({ map: numberTexture(raceNumber, cssColor) }),
  );
  roundel.rotation.x = -Math.PI / 2;
  roundel.position.set(0, y, z);
  root.add(roundel);
}
