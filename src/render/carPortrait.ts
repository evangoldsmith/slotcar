// Still pictures of cars for the menus: the real 3D model, in its own paint
// and parts, from a front three-quarter view on a clear background. Drawn
// with the game's renderer into an off-screen target and kept, so each car
// is only drawn once per visit.

import * as THREE from 'three';
import type { Build, CarDefinition, CarPaint } from '../sim/carStats';
import { createCarModel } from './carModels';
import { disposeObject } from './dispose';
import { addSunlight } from './environments/lighting';
import { applyShadowMode } from './shadows';

/** Size drawn at, pixels, before the empty edges are cut off: sharp at the cup screens' largest. */
const WIDTH = 1000;
const HEIGHT = 560;
/** Smooths the edges. */
const SAMPLES = 4;
const FOV = 24;
/** Where the camera stands, seen from the car; the distance is set to fit it. */
const VIEW_DIRECTION = new THREE.Vector3(1, 0.4, 0.72).normalize();

export type CarPortrait = (car: CarDefinition, paint: CarPaint, build?: Build) => string;

/** Moves the camera so the box fills the picture. */
function frameBox(camera: THREE.PerspectiveCamera, box: THREE.Box3): void {
  const center = box.getCenter(new THREE.Vector3());
  const corners = [box.min.x, box.max.x].flatMap((x) =>
    [box.min.y, box.max.y].flatMap((y) =>
      [box.min.z, box.max.z].map((z) => new THREE.Vector3(x, y, z)),
    ),
  );
  camera.position.copy(center).add(VIEW_DIRECTION);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const tanY = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const tanX = tanY * camera.aspect;
  const toCamera = camera.matrixWorldInverse;
  // How far back each corner needs the camera to be to stay in the picture.
  const back = corners.map((corner) => {
    const seen = corner.applyMatrix4(toCamera);
    return Math.max(Math.abs(seen.x) / tanX, Math.abs(seen.y) / tanY) + seen.z;
  });
  camera.position.addScaledVector(VIEW_DIRECTION, Math.max(...back));
  camera.updateMatrixWorld();
}

/** The rows and columns that hold anything, so the picture ends where the car does. */
function carBounds(pixels: Uint8Array) {
  const bounds = { left: WIDTH, right: -1, top: HEIGHT, bottom: -1 };
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (pixels[((HEIGHT - 1 - y) * WIDTH + x) * 4 + 3] === 0) continue;
      bounds.left = Math.min(bounds.left, x);
      bounds.right = Math.max(bounds.right, x);
      bounds.top = Math.min(bounds.top, y);
      bounds.bottom = Math.max(bounds.bottom, y);
    }
  }
  return bounds;
}

/** Copies the target's pixels, stored bottom row first and premultiplied, into an image. */
function toPicture(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget): string {
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);
  const { left, right, top, bottom } = carBounds(pixels);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context || right < left) return '';
  canvas.width = right - left + 1;
  canvas.height = bottom - top + 1;
  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const from = ((HEIGHT - 1 - y - top) * WIDTH + x + left) * 4;
      const to = (y * canvas.width + x) * 4;
      const alpha = pixels[from + 3] / 255;
      for (let c = 0; c < 3; c++) image.data[to + c] = alpha > 0 ? pixels[from + c] / alpha : 0;
      image.data[to + 3] = pixels[from + 3];
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

export function createCarPortraits(renderer: THREE.WebGLRenderer): CarPortrait {
  const kept = new Map<string, string>();
  return (car, paint, build = car.build ?? {}) => {
    const key = JSON.stringify([car.model, paint, build]);
    const known = kept.get(key);
    if (known) return known;

    const scene = new THREE.Scene();
    addSunlight(scene, {
      skyColor: 0xffffff,
      groundColor: 0x8a8078,
      ambientIntensity: 0.8,
      sunColor: 0xfff2dc,
      sunIntensity: 0.8,
      sunPosition: new THREE.Vector3(-5, 14, 10),
    });
    applyShadowMode(scene, 'off');
    const { root } = createCarModel(car.model, paint, build);
    scene.add(root);
    root.updateMatrixWorld(true);
    const camera = new THREE.PerspectiveCamera(FOV, WIDTH / HEIGHT, 0.1, 100);
    frameBox(camera, new THREE.Box3().setFromObject(root));

    const target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { samples: SAMPLES });
    const clearColor = renderer.getClearColor(new THREE.Color());
    const clearAlpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    const picture = toPicture(renderer, target);
    renderer.setRenderTarget(null);
    renderer.setClearColor(clearColor, clearAlpha);
    target.dispose();
    disposeObject(scene);
    kept.set(key, picture);
    return picture;
  };
}
