// The WebGL renderer and the shared perspective camera, plus resizing.
// Scenes (a track's world, the garage) are built elsewhere and drawn here.

import * as THREE from 'three';

/** Vertical field of view in landscape and portrait windows, degrees. */
const FOV_LANDSCAPE = 55;
const FOV_PORTRAIT = 68;
const CAMERA_NEAR = 0.3;
const CAMERA_FAR = 500;
/** Highest device pixel ratio rendered, to keep phones fast. */
const MAX_PIXEL_RATIO = 2;

export interface View {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  /** Matches the canvas and camera to the window. */
  resize(): void;
  render(scene: THREE.Scene, camera?: THREE.Camera): void;
}

function fieldOfView(): number {
  return innerWidth < innerHeight ? FOV_PORTRAIT : FOV_LANDSCAPE;
}

export function createView(): View {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.prepend(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(
    fieldOfView(),
    innerWidth / innerHeight,
    CAMERA_NEAR,
    CAMERA_FAR,
  );

  return {
    renderer,
    camera,
    resize() {
      renderer.setSize(innerWidth, innerHeight);
      camera.aspect = innerWidth / innerHeight;
      camera.fov = fieldOfView();
      camera.updateProjectionMatrix();
    },
    render(scene, viewCamera = camera) {
      renderer.render(scene, viewCamera);
    },
  };
}
