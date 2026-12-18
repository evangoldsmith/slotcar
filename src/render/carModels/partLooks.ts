// What some parts look like on a car, added to any model after it is built:
// coilovers lower the body, soft springs raise it, the big wing stands on
// struts over the rear deck and the low-drag kit adds a front lip. The other
// parts change only how the car drives.

import * as THREE from 'three';
import type { Build, CarPaint } from '../../sim/carStats';
import { flatMaterial } from '../materials';
import type { CarModel } from './parts';

/** How far coilovers lower the body, and soft springs raise it, units. */
const LOWERED_BY = 0.04;
const RAISED_BY = 0.035;
/** Big wing: distance in from the tail, height over the deck, width share of the car, chord and thickness, units. */
const WING_FROM_TAIL = 0.24;
const WING_HEIGHT = 0.24;
const WING_WIDTH_SHARE = 0.92;
const WING_CHORD = 0.28;
const WING_THICKNESS = 0.04;
const WING_TILT = 0.12;
const STRUT_SIZE = 0.035;
const ENDPLATE_HEIGHT = 0.16;
/** Low-drag kit's front lip: depth, thickness and how far it reaches forward of the nose, units. */
const LIP_DEPTH = 0.2;
const LIP_THICKNESS = 0.03;
const LIP_REACH = 0.03;
const TRIM_BLACK = 0x22242a;

export function applyPartLooks(model: CarModel, build: Build, paint: CarPaint): void {
  const { root } = model;
  const wheels = new Set<THREE.Object3D>(model.wheels.map((wheel) => wheel.mesh));
  const body = root.children.filter((child) => !wheels.has(child));
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  for (const part of body) bounds.expandByObject(part);
  if (bounds.isEmpty()) return;

  if (build.aero === 'big-wing') addWing(root, body, bounds, paint);
  if (build.aero === 'low-drag-kit') addLip(root, bounds);

  const rideShift =
    build.suspension === 'coilovers'
      ? -LOWERED_BY
      : build.suspension === 'soft-raised'
        ? RAISED_BY
        : 0;
  if (rideShift !== 0) {
    for (const child of root.children) if (!wheels.has(child)) child.position.y += rideShift;
  }
}

/** Height of the body's top surface at this point along the car, found by looking straight down. */
function deckHeight(body: THREE.Object3D[], bounds: THREE.Box3, z: number): number {
  const ray = new THREE.Raycaster(
    new THREE.Vector3(0, bounds.max.y + 1, z),
    new THREE.Vector3(0, -1, 0),
  );
  const hit = ray.intersectObjects(body, true)[0];
  return hit ? hit.point.y : (bounds.min.y + bounds.max.y) / 2;
}

function addWing(
  root: THREE.Group,
  body: THREE.Object3D[],
  bounds: THREE.Box3,
  paint: CarPaint,
): void {
  const z = bounds.min.z + WING_FROM_TAIL;
  const deck = deckHeight(body, bounds, z);
  const width = (bounds.max.x - bounds.min.x) * WING_WIDTH_SHARE;
  const top = deck + WING_HEIGHT;
  const accent = flatMaterial(paint.accent);
  const black = flatMaterial(TRIM_BLACK);
  const group = new THREE.Group();
  group.name = 'big-wing';

  const blade = new THREE.Mesh(new THREE.BoxGeometry(width, WING_THICKNESS, WING_CHORD), accent);
  blade.position.set(0, top, z);
  blade.rotation.x = WING_TILT;
  group.add(blade);
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(
      new THREE.BoxGeometry(STRUT_SIZE, WING_HEIGHT, STRUT_SIZE * 2),
      black,
    );
    strut.position.set(side * width * 0.28, deck + WING_HEIGHT / 2, z);
    const endplate = new THREE.Mesh(
      new THREE.BoxGeometry(STRUT_SIZE * 0.6, ENDPLATE_HEIGHT, WING_CHORD * 1.15),
      black,
    );
    endplate.position.set((side * width) / 2, top - ENDPLATE_HEIGHT * 0.25, z);
    group.add(strut, endplate);
  }
  for (const mesh of group.children) mesh.castShadow = true;
  root.add(group);
}

function addLip(root: THREE.Group, bounds: THREE.Box3): void {
  const width = (bounds.max.x - bounds.min.x) * 0.94;
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(width, LIP_THICKNESS, LIP_DEPTH),
    flatMaterial(TRIM_BLACK),
  );
  lip.name = 'front-lip';
  lip.position.set(0, bounds.min.y + LIP_THICKNESS / 2, bounds.max.z - LIP_DEPTH / 2 + LIP_REACH);
  root.add(lip);
}
