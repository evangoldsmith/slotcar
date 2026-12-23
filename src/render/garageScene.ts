// The garage's 3D view, also used to pick a car for a cup: the chosen car, with the look of its parts, turning
// slowly on a turntable under studio lights. Dragging turns the table by hand.
// The view is shifted so the car sits in the stage the garage layout leaves
// free between its panels. A cup puts its own picture behind the turntable.

import * as THREE from 'three';
import type { Build, CarDefinition, CarPaint } from '../sim/carStats';
import { createCarModel, type CarModel } from './carModels';
import { disposeObject } from './dispose';
import { flatMaterial } from './materials';
import { addSunlight } from './environments/lighting';

const BACKDROP_COLOR = 0x3b3440;
const PLATFORM_COLOR = 0xe9e3d6;
const PLATFORM_RIM_COLOR = 0xff5a4e;
const PLATFORM_RADIUS = 2.4;
/** Against a cup's picture the turntable is this much smaller, and drawn closer. */
const CUP_PLATFORM_SCALE = 0.8;
/** Turntable speed, radians per second. */
const SPIN_RATE = 0.5;
/** After a drag, how long before the table turns on its own again, seconds. */
const SPIN_RESUME_DELAY = 1.5;
const CAMERA_FOV = 32;
/** How much to zoom in for the share of the window the stage takes. */
const STAGE_ZOOM = 1.35;
const CAMERA_POSITION = new THREE.Vector3(0, 2.6, 7.4);
const LOOK_AT = new THREE.Vector3(0, 0.45, 0);

export interface GarageScene {
  showCar(car: CarDefinition, paint: CarPaint, build: Build): void;
  /** The picture behind the turntable (an image's URL), or null for the garage's plain wall. */
  setBackdrop(url: string | null): void;
  /** Turns the table by hand, radians; it rests a moment before turning on its own again. */
  turnBy(radians: number): void;
  /**
   * Turns the table and draws. `freeArea` is the part of the window not
   * covered by the garage panel, in CSS pixels.
   */
  render(renderer: THREE.WebGLRenderer, dt: number, freeArea: DOMRect): void;
  dispose(): void;
}

export function createGarageScene(): GarageScene {
  const scene = new THREE.Scene();
  addSunlight(scene, {
    skyColor: 0xffffff,
    groundColor: 0x6b5a4a,
    ambientIntensity: 0.8,
    sunColor: 0xfff2dc,
    sunIntensity: 0.9,
    sunPosition: new THREE.Vector3(6, 14, 8),
  });
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100);
  camera.position.copy(CAMERA_POSITION);
  camera.lookAt(LOOK_AT);

  const table = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(PLATFORM_RADIUS, PLATFORM_RADIUS, 0.2, 40),
    flatMaterial(PLATFORM_COLOR),
  );
  top.position.y = -0.1;
  top.receiveShadow = true;
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(PLATFORM_RADIUS + 0.12, PLATFORM_RADIUS + 0.12, 0.16, 40),
    flatMaterial(PLATFORM_RIM_COLOR),
  );
  rim.position.y = -0.16;
  const platform = new THREE.Group();
  platform.add(top, rim);
  table.add(platform);
  scene.add(table);

  const plainWall = new THREE.Color(BACKDROP_COLOR);
  const pictures = new Map<string, THREE.Texture>();
  let picture: THREE.Texture | null = null;
  let platformScale = 1;
  scene.background = plainWall;

  /** Fits the picture to the window like CSS "cover": filled, centered and cropped. */
  function coverWindow(texture: THREE.Texture): void {
    const image = texture.image as { width: number; height: number } | undefined;
    if (!image) return;
    const shape = innerWidth / innerHeight / (image.width / image.height);
    texture.repeat.set(Math.min(1, shape), Math.min(1, 1 / shape));
    texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2);
  }

  let model: CarModel | null = null;
  let restFor = 0;

  return {
    showCar(car, paint, build) {
      if (model) {
        table.remove(model.root);
        disposeObject(model.root);
      }
      model = createCarModel(car.model, paint, build);
      // The model's origin is its front pin; center it on the turntable.
      model.root.position.z = -model.centerZ;
      const holder = new THREE.Group();
      holder.add(model.root);
      table.add(holder);
      model = { ...model, root: holder };
    },
    setBackdrop(url) {
      picture = url === null ? null : (pictures.get(url) ?? new THREE.TextureLoader().load(url));
      if (url && picture) pictures.set(url, picture);
      scene.background = picture ?? plainWall;
      platformScale = picture ? CUP_PLATFORM_SCALE : 1;
      platform.scale.set(platformScale, 1, platformScale);
    },
    turnBy(radians) {
      table.rotation.y += radians;
      restFor = SPIN_RESUME_DELAY;
    },
    render(renderer, dt, freeArea) {
      if (restFor > 0) restFor -= dt;
      else table.rotation.y += SPIN_RATE * dt;
      if (picture) coverWindow(picture);
      const width = innerWidth;
      const height = innerHeight;
      camera.aspect = width / height;
      // Shift the picture so the car is centered in the free area.
      const offsetX = width / 2 - (freeArea.left + freeArea.width / 2);
      const offsetY = height / 2 - (freeArea.top + freeArea.height / 2);
      camera.setViewOffset(width, height, offsetX, offsetY, width, height);
      // Zoom to fit the free area: the stage is about two thirds of a
      // turntable wide, so the rim can tuck under the panels beside it.
      const share = Math.min(freeArea.width / width, freeArea.height / height);
      camera.zoom = THREE.MathUtils.clamp((share * STAGE_ZOOM) / platformScale, 0.45, 1);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
    dispose() {
      disposeObject(scene);
    },
  };
}
