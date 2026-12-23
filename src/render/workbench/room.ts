// The garage's surroundings at toy size: a plank bench with a cutting mat, a
// pegboard wall hung with tools, a shelf for the other cars, and the lamp,
// wheels and cans lying around. Everything plain is joined into one mesh.

import * as THREE from 'three';
import { joinUnder } from '../carModels/mergeParts';
import { CarSkinMaterial } from '../carModels/carSkin';
import { addSunlight } from '../environments/lighting';
import { flatMaterial } from '../materials';
import { cuttingMat, pegboard, planks, trackPiece } from './pictures';
import {
  block,
  COLORS,
  createPaints,
  group,
  hammer,
  part,
  pliers,
  ring,
  saw,
  screwdriver,
  spareWheel,
  sprayCan,
  tube,
  wrench,
} from './props';

const WALL_Z = -3.6;
/** Width of the bench and the wall, enough for a phone held sideways, units. */
const ROOM_WIDTH = 24;
/** Top of the shelf, and how far back its middle is. */
export const SHELF = { y: 3.02, z: -2.88 };
/** Top of the cutting mat, where the car stands, and its middle. */
export const MAT = { y: 0.05, z: -0.1 };

const picture = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map });

export function addRoom(scene: THREE.Scene): void {
  scene.background = new THREE.Color(0x24304a);
  addLights(scene);

  part(scene, block(ROOM_WIDTH, 0.4, 10), picture(planks()), 0, -0.2, 0.6);
  part(scene, block(6.6, MAT.y, 4.1), picture(cuttingMat()), 0, MAT.y / 2, MAT.z);
  // The board's picture covers half its width and repeats, to keep the holes sharp.
  const board = pegboard(ROOM_WIDTH / 2, 6);
  board.wrapS = THREE.RepeatWrapping;
  board.repeat.x = 2;
  part(scene, block(ROOM_WIDTH, 6, 0.06), picture(board), 0, 3.1, WALL_Z - 0.1);
  const track = group(scene, -5.7, 0, -2.3);
  track.rotation.y = 0.25;
  part(track, block(1.9, 2.6, 0.12), picture(trackPiece()), 0, 1.2, 0, [-0.28, 0, 0.05]);

  const things = new THREE.Group();
  scene.add(things);
  addShelf(things);
  addHangingTools(things);
  addBenchClutter(things);
  addLamp(things);
  joinUnder(things, new CarSkinMaterial(), new Set());
  things.traverse((object) => {
    object.castShadow = object.receiveShadow = true;
  });

  // The bulb glows, so it is not joined with the lit parts.
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6d0 }),
  );
  bulb.position.set(5.03, 1.94, -1.76);
  scene.add(bulb);
}

function addLights(scene: THREE.Scene): void {
  addSunlight(scene, {
    skyColor: 0xfff6e8,
    groundColor: 0x7a5a44,
    ambientIntensity: 0.66,
    sunColor: 0xfff0d6,
    sunIntensity: 0.6,
    sunPosition: new THREE.Vector3(-8, 16, 18),
    shadowExtent: 9,
    shadowFar: 45,
  });
  const lamp = new THREE.SpotLight(0xffe2a8, 0.55, 14, 0.8, 0.9, 1);
  lamp.position.set(4.9, 3.4, -1.2);
  scene.add(lamp, lamp.target);
}

function addShelf(into: THREE.Group): void {
  const paints = createPaints();
  part(into, block(9.4, 0.14, 1.5), paints(COLORS.darkWood), 0, SHELF.y - 0.07, WALL_Z + 0.7);
  for (const x of [-4.2, 0, 4.2]) {
    part(into, block(0.12, 0.5, 1.1), paints(COLORS.ink), x, 2.66, WALL_Z + 0.55);
  }
}

function addHangingTools(into: THREE.Group): void {
  const paints = createPaints();
  const hang = (x: number, y: number, scale: number) => group(into, x, y, WALL_Z + 0.09, scale);
  wrench(paints, hang(-6.2, 2.7, 1.7));
  wrench(paints, hang(-5.6, 2.75, 1.35));
  hammer(paints, hang(5.7, 2.6, 1.7));
  pliers(paints, hang(6.6, 2.8, 1.6), COLORS.blue);
  screwdriver(paints, hang(-3.2, 1.75, 1.4), COLORS.red);
  screwdriver(paints, hang(-2.7, 1.75, 1.4), COLORS.yellow);
  screwdriver(paints, hang(-2.2, 1.75, 1.4), COLORS.blue);
  pliers(paints, hang(2.6, 1.8, 1.3), COLORS.red);
  saw(paints, hang(-0.1, 1.8, 1.35));
}

function addBenchClutter(into: THREE.Group): void {
  const paints = createPaints();
  const driver = group(into, -4.6, 0.22, 0.4, 2);
  driver.rotation.set(Math.PI / 2, 0, -0.5);
  screwdriver(paints, driver, COLORS.red);
  const spanner = group(into, 4.3, 0.12, 0.3, 1.7);
  spanner.rotation.set(-Math.PI / 2, 0, -0.35);
  wrench(paints, spanner);

  // Two wheels in a pile and one leaning on it.
  for (const [x, y, z, tilt, turn] of [
    [3.75, 0.18, -1.75, Math.PI / 2, 0],
    [3.85, 0.54, -1.75, Math.PI / 2, 0],
    [4.55, 0.43, -1.6, 0, -0.5],
  ]) {
    const wheel = group(into, x, y, z);
    wheel.rotation.set(tilt, turn, 0);
    spareWheel(paints, wheel, 0.42, 0.36);
  }
  sprayCan(paints, group(into, 3, 0, -2.5, 1.5), COLORS.yellow);
  sprayCan(paints, group(into, 2.55, 0, -2.7, 1.5), COLORS.blue);

  // A mug of pencils.
  const mug = group(into, -4.2, 0, -2.4);
  part(mug, tube(0.38, 0.8, 0.42), paints(COLORS.cream), 0, 0.4);
  part(mug, ring(0.22, 0.06), paints(COLORS.cream), -0.46, 0.42);
  for (const [lean, color] of [
    [0.12, COLORS.red],
    [-0.12, COLORS.yellow],
    [0, COLORS.blue],
  ]) {
    part(mug, tube(0.035, 1.2), paints(color), lean, 0.95, lean, [lean, 0, -lean * 1.4]);
  }
}

function addLamp(into: THREE.Group): void {
  const paints = createPaints();
  const lamp = group(into, 6.1, 0, -1.9);
  part(lamp, tube(0.7, 0.14), paints(COLORS.red), 0, 0.07);
  part(lamp, tube(0.06, 1.6), paints(COLORS.steel), 0.1, 0.85, 0, [0, 0, -0.12]);
  part(lamp, tube(0.06, 1.3), paints(COLORS.steel), -0.3, 1.95, 0.1, [0.15, 0, 0.95]);
  const shade = group(lamp, -0.95, 2.15, 0.2, 0.8);
  shade.rotation.set(0.25, 0, -0.5);
  const cone = new THREE.ConeGeometry(0.75, 0.9, 28, 1, true);
  part(shade, cone, flatMaterial(COLORS.red, { side: THREE.DoubleSide }));
}
