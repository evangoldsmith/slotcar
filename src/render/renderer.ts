// The WebGL renderer and the shared perspective camera, plus resizing and
// the automatic resolution (resolution.ts). Scenes (a track's world, the
// garage) are built elsewhere and drawn here.

import * as THREE from 'three';
import { createResolutionGovernor, type ResolutionGovernor } from './resolution';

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
  /**
   * Turns automatic resolution on or off. Off, the view always draws at the
   * screen's full resolution (up to 2×).
   */
  setAdaptiveResolution(on: boolean): void;
  /** Records a drawn frame's time, seconds, and, when adaptive, lowers or raises the resolution to suit. */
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

export function createView(): View {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const maxRatio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO);
  renderer.setPixelRatio(maxRatio);
  let resolution: ResolutionGovernor | null = null;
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
    setAdaptiveResolution(on) {
      resolution = on ? createResolutionGovernor(maxRatio) : null;
      renderer.setPixelRatio(maxRatio);
    },
    adaptResolution(dt) {
      const ratio = resolution?.frame(dt) ?? null;
      if (ratio !== null) renderer.setPixelRatio(ratio);
    },
    render(scene, viewCamera = camera) {
      renderer.render(scene, viewCamera);
    },
    renderSplit(scene, first, second) {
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
