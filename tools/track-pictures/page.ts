// The page shoot.ts photographs: one track with the show race's four cars,
// drawn once from a given spot. `?track=` picks the track.

import * as THREE from 'three';
import { createCarView } from '../../src/render/cars';
import { buildWorld } from '../../src/render/world';
import { createShowRace } from '../../src/sim/showRace';
import { findTrack } from '../../src/sim/tracks';
import type { Shot } from './shots';

declare global {
  interface Window {
    /** Draws one picture; the canvas then shows it. */
    takePicture?: (shot: Shot) => void;
  }
}

const NEAR = 0.3;

const show = createShowRace(findTrack(new URLSearchParams(location.search).get('track')));
const { track, racers } = show.race;
const world = buildWorld(track, { shadows: 'live', detail: 'light' });
const views = racers.map(({ car }, lane) =>
  createCarView(world.scene, car, show.paints[lane], 'live', track.floor),
);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(renderer.domElement);
world.update(0);

window.takePicture = ({ lapShare, angle, distance, height, fov, aim }) => {
  // Race on until the first lane's car reaches the spot.
  const { car } = racers[0];
  const at = lapShare * track.lanes[0].length;
  const isThere = () => Math.abs(car.distance - at) < 1;
  while (isThere()) show.step();
  while (!isThere()) show.step();
  racers.forEach((racer, lane) => views[lane].update(racer.car));

  const cars = new THREE.Vector3();
  for (const { car: each } of racers) {
    const { x, y, z } = each.position;
    cars.add(new THREE.Vector3(x, y, z).divideScalar(racers.length));
  }
  const camera = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, NEAR, world.cameraFar);
  const turn = THREE.MathUtils.degToRad(angle);
  camera.position.set(
    cars.x + Math.cos(turn) * distance,
    cars.y + height,
    cars.z + Math.sin(turn) * distance,
  );
  const [right, up] = aim;
  camera.lookAt(cars.x + Math.sin(turn) * right, cars.y + up, cars.z - Math.cos(turn) * right);
  renderer.render(world.scene, camera);
};
