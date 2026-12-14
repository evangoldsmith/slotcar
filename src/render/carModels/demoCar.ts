// The demo car: a chunky low-poly open-wheel racer built from boxes, with a
// bubble canopy, rear wing, race-number roundel and four spinning wheels.
// The model's origin is the front guide pin, so it pivots there when the
// tail swings out; the body extends backwards along -z.

import * as THREE from 'three';
import { flatMaterial } from '../materials';

const BODY_SHININESS = 80;
const TRIM_COLOR = 0xffffff;
const TRIM_SHININESS = 60;
const CANOPY_COLOR = 0x23344d;
const CANOPY_SHININESS = 120;
const TYRE_COLOR = 0x22242a;
const HUB_COLOR = 0xe8e8e8;
const ROUNDEL_RADIUS = 0.24;
const NUMBER_TEXTURE_SIZE = 64;

/** Front and rear axles: [half track, z position, wheel radius, tyre width], units. */
const AXLES: readonly [number, number, number, number][] = [
  [0.6, -0.45, 0.22, 0.22],
  [0.64, -1.6, 0.27, 0.3],
];

export interface CarModel {
  readonly root: THREE.Group;
  /** Wheel groups with their radius; they spin around x as the car drives. */
  readonly wheels: readonly { readonly mesh: THREE.Group; readonly radius: number }[];
}

/** White disc with the race number in the body color, drawn on a canvas. */
function numberTexture(raceNumber: number, cssColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = NUMBER_TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, 7);
  ctx.fill();
  ctx.fillStyle = cssColor;
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(raceNumber), 32, 35);
  return new THREE.CanvasTexture(canvas);
}

export function createDemoCarModel(bodyColor: number, raceNumber: number): CarModel {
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

  const cssColor = '#' + bodyColor.toString(16).padStart(6, '0');
  const roundel = new THREE.Mesh(
    new THREE.CircleGeometry(ROUNDEL_RADIUS, 20),
    new THREE.MeshBasicMaterial({ map: numberTexture(raceNumber, cssColor) }),
  );
  roundel.rotation.x = -Math.PI / 2;
  roundel.position.set(0, 0.485, -0.55);
  root.add(roundel);

  const tyre = flatMaterial(TYRE_COLOR);
  const hub = flatMaterial(HUB_COLOR);
  const wheels: { mesh: THREE.Group; radius: number }[] = [];
  for (const [halfTrack, z, radius, width] of AXLES) {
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

  return { root, wheels };
}
