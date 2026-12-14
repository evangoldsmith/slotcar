// The demo circuit's surroundings: blue sky with fog, sunlight, a big grass
// field, trees, hay bales and the grandstand. Unchanged from the demo.

import * as THREE from 'three';
import type { Track } from '../../sim/track';
import { flatMaterial } from '../materials';
import { addScenery } from '../scenery/scenery';
import { addSunlight } from './lighting';

const SKY_COLOR = 0xa9dcf2;
/** Fog starts and is complete at these distances from the camera, units. */
const FOG_NEAR = 140;
const FOG_FAR = 300;
const GROUND_COLOR = 0x8fcf6f;
const GROUND_SIZE = 600;
/** Far plane for the park: past the fog, everything is sky colored anyway, units. */
export const PARK_CAMERA_FAR = 500;

export function addSkyAndLights(scene: THREE.Scene): void {
  scene.background = new THREE.Color(SKY_COLOR);
  scene.fog = new THREE.Fog(SKY_COLOR, FOG_NEAR, FOG_FAR);
  addSunlight(scene, {
    skyColor: 0xe8f6ff,
    groundColor: 0x6a8f4a,
    ambientIntensity: 0.75,
    sunColor: 0xfff2dc,
    sunIntensity: 0.95,
    sunPosition: new THREE.Vector3(45, 80, 35),
  });
}

/** The big grass plane the track sits on. */
export function addGround(scene: THREE.Scene): void {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE),
    flatMaterial(GROUND_COLOR),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}

export function addParkScenery(scene: THREE.Scene, track: Track): void {
  addGround(scene);
  addScenery(scene, track);
}
