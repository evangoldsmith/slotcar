// The renderer, camera, lights, sky, fog and ground, plus resizing. Track,
// scenery and cars are added to the scene by their own modules.

import * as THREE from 'three';
import { flatMaterial } from './materials';

const SKY_COLOR = 0xa9dcf2;
/** Fog starts and is complete at these distances from the camera, units. */
const FOG_NEAR = 140;
const FOG_FAR = 300;
/** Vertical field of view in landscape and portrait windows, degrees. */
const FOV_LANDSCAPE = 55;
const FOV_PORTRAIT = 68;
const CAMERA_NEAR = 0.3;
const CAMERA_FAR = 500;
/** Highest device pixel ratio rendered, to keep phones fast. */
const MAX_PIXEL_RATIO = 2;

const HEMISPHERE_SKY = 0xe8f6ff;
const HEMISPHERE_GROUND = 0x6a8f4a;
const HEMISPHERE_INTENSITY = 0.75;
const SUN_COLOR = 0xfff2dc;
const SUN_INTENSITY = 0.95;
const SUN_POSITION = new THREE.Vector3(45, 80, 35);
const SHADOW_MAP_SIZE = 2048;
/** Half-size of the square area the sun's shadow covers, units. */
const SHADOW_EXTENT = 80;
const SHADOW_NEAR = 10;
const SHADOW_FAR = 200;
const SHADOW_BIAS = -0.0008;

const GROUND_COLOR = 0x8fcf6f;
const GROUND_SIZE = 600;

export interface SceneView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** Matches the canvas and camera to the window. */
  resize(): void;
  render(): void;
}

function fieldOfView(): number {
  return innerWidth < innerHeight ? FOV_PORTRAIT : FOV_LANDSCAPE;
}

export function createSceneView(): SceneView {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_COLOR);
  scene.fog = new THREE.Fog(SKY_COLOR, FOG_NEAR, FOG_FAR);
  const camera = new THREE.PerspectiveCamera(
    fieldOfView(),
    innerWidth / innerHeight,
    CAMERA_NEAR,
    CAMERA_FAR,
  );

  scene.add(new THREE.HemisphereLight(HEMISPHERE_SKY, HEMISPHERE_GROUND, HEMISPHERE_INTENSITY));
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY);
  sun.position.copy(SUN_POSITION);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  Object.assign(sun.shadow.camera, {
    left: -SHADOW_EXTENT,
    right: SHADOW_EXTENT,
    top: SHADOW_EXTENT,
    bottom: -SHADOW_EXTENT,
    near: SHADOW_NEAR,
    far: SHADOW_FAR,
  });
  sun.shadow.bias = SHADOW_BIAS;
  scene.add(sun);

  return {
    renderer,
    scene,
    camera,
    resize() {
      renderer.setSize(innerWidth, innerHeight);
      camera.aspect = innerWidth / innerHeight;
      camera.fov = fieldOfView();
      camera.updateProjectionMatrix();
    },
    render() {
      renderer.render(scene, camera);
    },
  };
}

/** The big grass plane the table sits on. */
export function addGround(scene: THREE.Scene): void {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE),
    flatMaterial(GROUND_COLOR),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}
