// The WebGL renderer and the shared perspective camera, plus resizing and
// the automatic resolution (resolution.ts). Scenes (a track's world, the
// garage) are built elsewhere and drawn here.

import * as THREE from 'three';
import type { GraphicsProfile } from './graphics';
import { createResolutionGovernor } from './resolution';
import { redrawShadows } from './shadows';

/** Vertical field of view in landscape and portrait windows, degrees. */
const FOV_LANDSCAPE = 55;
const FOV_PORTRAIT = 68;
const CAMERA_NEAR = 0.3;
const CAMERA_FAR = 500;

export interface View {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  /** What the graphics mode draws, fixed for the visit. */
  readonly graphics: GraphicsProfile;
  /** Matches the canvas and camera to the window. */
  resize(): void;
  /** Records a drawn frame's time, seconds, and, when the resolution is adaptive, lowers or raises it to suit. */
  adaptResolution(dt: number): void;
  render(scene: THREE.Scene, camera?: THREE.Camera): void;
  /**
   * Draws the scene twice, one camera per half of the window: side by side
   * when the window is wide, top and bottom when it is tall. `first` gets the
   * left or top half. Returns true when the split is top and bottom.
   */
  renderSplit(
    scene: THREE.Scene,
    first: THREE.PerspectiveCamera,
    second: THREE.PerspectiveCamera,
  ): boolean;
}

/** A split is stacked (top and bottom) when the window is taller than this share of its width. */
const STACKED_SPLIT_RATIO = 0.9;

function fieldOfView(): number {
  return innerWidth < innerHeight ? FOV_PORTRAIT : FOV_LANDSCAPE;
}

export function createView(graphics: GraphicsProfile): View {
  const renderer = new THREE.WebGLRenderer({ antialias: graphics.antialias });
  const maxRatio = Math.min(devicePixelRatio || 1, graphics.maxPixelRatio);
  renderer.setPixelRatio(maxRatio);
  const resolution = graphics.adaptiveResolution ? createResolutionGovernor(maxRatio) : null;
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  // Soft-edged shadows read the shadow map many times per pixel; phones get the plain kind.
  renderer.shadowMap.type =
    graphics.shadows === 'live' ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
  document.body.prepend(renderer.domElement);

  // A phone may drop everything on the GPU while the game is in the background,
  // shadows drawn only once included, so those are asked for again afterwards.
  let restores = 0;
  renderer.domElement.addEventListener('webglcontextrestored', () => restores++);
  const shadowsDrawn = new WeakMap<THREE.Scene, number>();
  function keepShadows(scene: THREE.Scene): void {
    if (shadowsDrawn.get(scene) === restores) return;
    shadowsDrawn.set(scene, restores);
    redrawShadows(scene);
  }

  const camera = new THREE.PerspectiveCamera(
    fieldOfView(),
    innerWidth / innerHeight,
    CAMERA_NEAR,
    CAMERA_FAR,
  );

  return {
    renderer,
    camera,
    graphics,
    resize() {
      renderer.setSize(innerWidth, innerHeight);
      camera.aspect = innerWidth / innerHeight;
      camera.fov = fieldOfView();
      camera.updateProjectionMatrix();
    },
    adaptResolution(dt) {
      const ratio = resolution?.frame(dt) ?? null;
      if (ratio !== null) renderer.setPixelRatio(ratio);
    },
    render(scene, viewCamera = camera) {
      keepShadows(scene);
      renderer.render(scene, viewCamera);
    },
    renderSplit(scene, first, second) {
      keepShadows(scene);
      const width = innerWidth;
      const height = innerHeight;
      const stacked = height > width * STACKED_SPLIT_RATIO;
      const halfWidth = stacked ? width : Math.floor(width / 2);
      const halfHeight = stacked ? Math.floor(height / 2) : height;
      // Viewports count from the bottom-left corner.
      const halves = stacked
        ? [
            { camera: first, x: 0, y: height - halfHeight },
            { camera: second, x: 0, y: 0 },
          ]
        : [
            { camera: first, x: 0, y: 0 },
            { camera: second, x: width - halfWidth, y: 0 },
          ];
      renderer.setScissorTest(true);
      for (const half of halves) {
        const aspect = halfWidth / halfHeight;
        const fov = aspect < 1 ? FOV_PORTRAIT : FOV_LANDSCAPE;
        if (half.camera.aspect !== aspect || half.camera.fov !== fov) {
          half.camera.aspect = aspect;
          half.camera.fov = fov;
          half.camera.updateProjectionMatrix();
        }
        renderer.setViewport(half.x, half.y, halfWidth, halfHeight);
        renderer.setScissor(half.x, half.y, halfWidth, halfHeight);
        renderer.render(scene, half.camera);
      }
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, width, height);
      return stacked;
    },
  };
}
