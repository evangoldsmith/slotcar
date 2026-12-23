// The things lying on and hanging over the garage's workbench: hand tools,
// spare wheels, cans and paint pots, each built from a few flat-shaded shapes.
// Hanging tools face the camera (+z) and are about one unit tall at scale 1.

import * as THREE from 'three';
import { flatMaterial } from '../materials';

type Turn = [x: number, y: number, z: number];

export const COLORS = {
  steel: 0xc3cbd6,
  ink: 0x2a3142,
  red: 0xff5a4e,
  yellow: 0xffc93c,
  blue: 0x3a7bff,
  cream: 0xf4eddd,
  wood: 0xc98d55,
  darkWood: 0xa86f3f,
  rubber: 0x23262f,
  hub: 0xdfe4ea,
};

const TAU = Math.PI * 2;

/** One material per color, so the whole bench can be merged into a few draws. */
export type Paints = (color: number) => THREE.MeshLambertMaterial;

export function createPaints(): Paints {
  const kept = new Map<number, THREE.MeshLambertMaterial>();
  return (color) => {
    let material = kept.get(color);
    if (!material) kept.set(color, (material = flatMaterial(color)));
    return material;
  };
}

/** Adds a shape that casts and catches shadows. */
export function part(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  turn: Turn = [0, 0, 0],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(...turn);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export const block = (width: number, height: number, depth: number) =>
  new THREE.BoxGeometry(width, height, depth);
export const tube = (radius: number, length: number, topRadius = radius, sides = 20) =>
  new THREE.CylinderGeometry(topRadius, radius, length, sides);
export const ring = (radius: number, thickness: number, sides = 22, arc = TAU) =>
  new THREE.TorusGeometry(radius, thickness, 10, sides, arc);

/** A flat shape cut from a sheet. */
function sheet(points: readonly (readonly [number, number])[], depth: number) {
  const outline = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false });
}

export function group(parent: THREE.Object3D, x = 0, y = 0, z = 0, scale = 1): THREE.Group {
  const made = new THREE.Group();
  made.position.set(x, y, z);
  made.scale.setScalar(scale);
  parent.add(made);
  return made;
}

export function wrench(paints: Paints, into: THREE.Group): void {
  const steel = paints(COLORS.steel);
  part(into, block(0.12, 0.7, 0.05), steel);
  part(into, ring(0.11, 0.05), steel, 0, -0.42);
  // The open end: three quarters of a ring, open at the top.
  part(into, ring(0.13, 0.06, 18, Math.PI * 1.5), steel, 0, 0.45, 0, [0, 0, Math.PI * 0.75]);
}

export function screwdriver(paints: Paints, into: THREE.Group, handle: number): void {
  part(into, tube(0.09, 0.4, 0.11, 8), paints(handle), 0, 0.25);
  part(into, tube(0.05, 0.08), paints(COLORS.ink), 0, 0.02);
  part(into, tube(0.03, 0.5, 0.03, 8), paints(COLORS.steel), 0, -0.27);
}

export function hammer(paints: Paints, into: THREE.Group): void {
  part(into, tube(0.05, 0.85, 0.045, 8), paints(COLORS.wood), 0, -0.1);
  part(into, block(0.2, 0.16, 0.14), paints(COLORS.ink), 0, 0.34);
  part(into, tube(0.09, 0.14), paints(COLORS.steel), -0.16, 0.34, 0, [0, 0, Math.PI / 2]);
  const claw = sheet(
    [
      [0, -0.07],
      [0.26, -0.02],
      [0.26, 0.02],
      [0, 0.07],
    ],
    0.12,
  );
  part(into, claw, paints(COLORS.steel), 0.08, 0.35, -0.06);
}

export function pliers(paints: Paints, into: THREE.Group, handles: number): void {
  for (const side of [-1, 1]) {
    part(into, block(0.08, 0.5, 0.06), paints(handles), side * 0.09, -0.25, 0, [0, 0, side * 0.18]);
    const jaw = paints(COLORS.steel);
    part(into, block(0.08, 0.26, 0.06), jaw, side * 0.045, 0.13, 0, [0, 0, side * -0.12]);
  }
  part(into, tube(0.07, 0.08), paints(COLORS.steel), 0, 0, 0, [Math.PI / 2, 0, 0]);
}

export function saw(paints: Paints, into: THREE.Group): void {
  const blade = sheet(
    [
      [-0.7, 0],
      [0.5, -0.14],
      [0.5, 0.2],
      [-0.7, 0.1],
    ],
    0.03,
  );
  part(into, blade, paints(COLORS.steel));
  part(into, ring(0.15, 0.055), paints(COLORS.wood), 0.62, 0.03, 0.015);
}

/** A slot-car wheel standing up, its face towards the camera. */
export function spareWheel(paints: Paints, into: THREE.Group, radius: number, width: number): void {
  const spokes = 5;
  const flat: Turn = [Math.PI / 2, 0, 0];
  const tire = part(into, ring(radius * 0.74, radius * 0.27), paints(COLORS.rubber));
  tire.scale.z = width / (radius * 0.54);
  part(
    into,
    tube(radius * 0.52, width * 0.55, radius * 0.52, 16),
    paints(COLORS.hub),
    0,
    0,
    0,
    flat,
  );
  for (let i = 0; i < spokes; i++) {
    const angle = (i / spokes) * TAU;
    const reach = radius * 0.26;
    const spoke = block(radius * 0.12, radius * 0.5, width * 0.62);
    const steel = paints(COLORS.steel);
    part(into, spoke, steel, Math.sin(angle) * reach, Math.cos(angle) * reach, 0, [0, 0, -angle]);
  }
  part(into, tube(radius * 0.12, width * 0.7), paints(COLORS.red), 0, 0, 0, flat);
}

export function sprayCan(paints: Paints, into: THREE.Group, color: number): void {
  part(into, tube(0.13, 0.5), paints(color), 0, 0.25);
  part(into, tube(0.13, 0.08, 0.07), paints(COLORS.steel), 0, 0.53);
  part(into, tube(0.06, 0.1), paints(COLORS.cream), 0, 0.6);
}

/** A tin with a band in its color. Open, its lid lies in front of it. */
export function paintPot(paints: Paints, into: THREE.Group, color: number, open: boolean): void {
  part(into, tube(0.26, 0.4), paints(COLORS.cream), 0, 0.2);
  part(into, tube(0.268, 0.2, 0.268, 24), paints(color), 0, 0.2);
  part(into, ring(0.255, 0.02), paints(COLORS.steel), 0, 0.4, 0, [Math.PI / 2, 0, 0]);
  if (open) {
    part(into, tube(0.235, 0.02), paints(color), 0, 0.4);
    part(into, tube(0.27, 0.05), paints(color), 0.42, 0.03, 0.2);
  } else {
    part(into, tube(0.27, 0.07), paints(color), 0, 0.44);
    part(into, tube(0.2, 0.03), paints(color), 0, 0.485);
  }
}
