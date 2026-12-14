// The demo car: a chunky low-poly open-wheel racer built from boxes, with a
// bubble canopy, rear wing, race-number roundel and four spinning wheels.
// The model's origin is the front guide pin, so it pivots there when the
// tail swings out; the body extends backwards along -z.

import * as THREE from 'three';
import type { CarPaint } from '../../sim/carStats';
import { addWheels, numberTexture, type Axle, type CarModel } from './parts';

const BODY_SHININESS = 80;
const TRIM_COLOR = 0xffffff;
const TRIM_SHININESS = 60;
const CANOPY_COLOR = 0x23344d;
const CANOPY_SHININESS = 120;

/** Front and rear axles. */
const AXLES: readonly Axle[] = [
  { halfTrack: 0.6, z: -0.45, radius: 0.22, width: 0.22 },
  { halfTrack: 0.64, z: -1.6, radius: 0.27, width: 0.3 },
];
/** Middle of the car along z, units. */
const CENTER_Z = -0.95;
const ROUNDEL_RADIUS = 0.24;

/** The demo car keeps its own look: body color plus a white trim stripe; the accent color is unused. */
export function createDemoCarModel(paint: CarPaint): CarModel {
  const bodyColor = new THREE.Color(paint.body);
  const root = new THREE.Group();
  const body = new THREE.MeshPhongMaterial({
    color: bodyColor,
    shininess: BODY_SHININESS,
    flatShading: true,
  });
  const trim = new THREE.MeshPhongMaterial({ color: TRIM_COLOR, shininess: TRIM_SHININESS });
  const addPart = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    root.add(mesh);
    return mesh;
  };

  addPart(new THREE.BoxGeometry(1.05, 0.28, 1.9), body, 0, 0.32, -1.05); // main body
  addPart(new THREE.BoxGeometry(1.3, 0.2, 0.85), body, 0, 0.26, -1.3); // side pods
  addPart(new THREE.BoxGeometry(0.85, 0.16, 0.5), body, 0, 0.24, -0.1); // nose
  addPart(new THREE.BoxGeometry(0.24, 0.3, 1.92), trim, 0, 0.33, -1.05); // center stripe
  const canopy = addPart(
    new THREE.SphereGeometry(0.5, 10, 8),
    new THREE.MeshPhongMaterial({ color: CANOPY_COLOR, shininess: CANOPY_SHININESS }),
    0,
    0.48,
    -1.2,
  );
  canopy.scale.set(0.72, 0.5, 1.0);
  addPart(new THREE.BoxGeometry(1.25, 0.07, 0.34), body, 0, 0.72, -1.95); // rear wing
  for (const side of [-1, 1]) {
    addPart(new THREE.BoxGeometry(0.07, 0.28, 0.07), trim, side * 0.38, 0.56, -1.88); // wing struts
  }

  const cssColor = '#' + bodyColor.getHexString();
  const roundel = new THREE.Mesh(
    new THREE.CircleGeometry(ROUNDEL_RADIUS, 20),
    new THREE.MeshBasicMaterial({ map: numberTexture(paint.number, cssColor) }),
  );
  roundel.rotation.x = -Math.PI / 2;
  roundel.position.set(0, 0.485, -0.55);
  root.add(roundel);

  return { root, wheels: addWheels(root, AXLES), centerZ: CENTER_Z };
}
