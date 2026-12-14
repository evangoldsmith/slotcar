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

/**
 * A shell joined through the cross-sections, mirrored to both sides, with
 * flat caps at the first and last section. It is open underneath. Sections
 * go from front to back. Flat-shaded, it reads as a faceted low-poly panel.
 */
export function addLoft(
  parent: THREE.Object3D,
  material: THREE.Material,
  sections: readonly LoftSection[],
): THREE.Mesh {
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
  const positions: number[] = [];
  const triangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) =>
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);

  for (let s = 0; s + 1 < rings.length; s++) {
    const front = rings[s];
    const back = rings[s + 1];
    for (let i = 0; i + 1 < front.length; i++) {
      // Wound so the outside faces outward (front is +z, outline goes up the right side).
      triangle(front[i], back[i], back[i + 1]);
      triangle(front[i], back[i + 1], front[i + 1]);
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
  return addMesh(parent, geometry, material, 0, 0, 0);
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
  const rimMaterial = new THREE.MeshPhongMaterial({ color: RIM_COLOR, shininess: 90 });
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
      if (rim) addRim(wheel, radius * rim.size, width, rim.spokes, rimMaterial, dish);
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
  spokes: number,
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
        new THREE.BoxGeometry(0.02, radius * 0.95, radius * 0.22),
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
