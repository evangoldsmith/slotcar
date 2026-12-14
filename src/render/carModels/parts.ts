// Shared building blocks for the car models: paint, extruded side profiles,
// wheels, the race-number roundel and small boxes. Every model's origin is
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

/** One axle: half the distance between the wheels, its z, wheel radius and tyre width. */
export interface Axle {
  halfTrack: number;
  z: number;
  radius: number;
  width: number;
}

export function addWheels(root: THREE.Group, axles: readonly Axle[]): CarModel['wheels'] {
  const tyre = flatMaterial(TYRE_COLOR);
  const hub = flatMaterial(HUB_COLOR);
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
      const hubMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width + 0.02, 6).rotateZ(
          Math.PI / 2,
        ),
        hub,
      );
      wheel.add(tyreMesh, hubMesh);
      root.add(wheel);
      wheels.push({ mesh: wheel, radius });
    }
  }
  return wheels;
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
