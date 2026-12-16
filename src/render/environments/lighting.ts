// The two-light setup every environment uses: a hemisphere light for soft
// ambient color and one shadow-casting directional "sun".

import * as THREE from 'three';

const SHADOW_MAP_SIZE = 2048;
/** Half-size of the square area the sun's shadow covers, units. */
const SHADOW_EXTENT = 80;
const SHADOW_NEAR = 10;
const SHADOW_FAR = 200;
const SHADOW_BIAS = -0.0008;

export interface SunlightSettings {
  skyColor: number;
  groundColor: number;
  ambientIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: THREE.Vector3;
  /** Point the sun aims at. Defaults to the origin. */
  sunTarget?: THREE.Vector3;
  /** Half-size of the square the sun's shadow covers, units. Defaults to SHADOW_EXTENT. */
  shadowExtent?: number;
  /** Far end of the shadow camera, units. Defaults to SHADOW_FAR. */
  shadowFar?: number;
}

export function addSunlight(scene: THREE.Scene, settings: SunlightSettings): void {
  scene.add(
    new THREE.HemisphereLight(settings.skyColor, settings.groundColor, settings.ambientIntensity),
  );
  const sun = new THREE.DirectionalLight(settings.sunColor, settings.sunIntensity);
  sun.position.copy(settings.sunPosition);
  if (settings.sunTarget) {
    sun.target.position.copy(settings.sunTarget);
    scene.add(sun.target);
  }
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  const extent = settings.shadowExtent ?? SHADOW_EXTENT;
  Object.assign(sun.shadow.camera, {
    left: -extent,
    right: extent,
    top: extent,
    bottom: -extent,
    near: SHADOW_NEAR,
    far: settings.shadowFar ?? SHADOW_FAR,
  });
  sun.shadow.bias = SHADOW_BIAS;
  scene.add(sun);
}
