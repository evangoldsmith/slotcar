// The turntable a car for a cup is picked on: the chosen car, with the look of
// its parts, turning slowly in front of the cup's picture. Dragging turns the
// table by hand. The view is shifted so the car sits in the stage the page
// leaves free. (The garage itself is the workbench, in workbench/.)

import * as THREE from 'three';
import type { Build, CarDefinition, CarPaint } from '../sim/carStats';
import { createCarModel, type CarModel } from './carModels';
import { disposeObject } from './dispose';
import { flatMaterial } from './materials';
import { addSunlight } from './environments/lighting';

const PLATFORM_COLOR = 0xe9e3d6;
const PLATFORM_RIM_COLOR = 0xff5a4e;
const PLATFORM_RADIUS = 1.92;
const PLATFORM_RIM = 0.1;
/** Turntable speed, radians per second. */
const SPIN_RATE = 0.5;
/** After a drag, how long before the table turns on its own again, seconds. */
const SPIN_RESUME_DELAY = 1.5;
const CAMERA_FOV = 32;
/** How much to zoom in for the share of the window the stage takes. */
const STAGE_ZOOM = 1.69;
const CAMERA_POSITION = new THREE.Vector3(0, 2.6, 7.4);
const LOOK_AT = new THREE.Vector3(0, 0.45, 0);

export interface GarageScene {
  showCar(car: CarDefinition, paint: CarPaint, build: Build): void;
  /** The picture behind the turntable (an image's URL). */
  setBackdrop(url: string): void;
  /** Turns the table by hand, radians; it rests a moment before turning on its own again. */
  turnBy(radians: number): void;
  /**
   * Turns the table and draws. `freeArea` is the part of the window not
   * covered by the page's panels, in CSS pixels.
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
    new THREE.CylinderGeometry(
      PLATFORM_RADIUS + PLATFORM_RIM,
      PLATFORM_RADIUS + PLATFORM_RIM,
      0.16,
      40,
    ),
    flatMaterial(PLATFORM_RIM_COLOR),
  );
  rim.position.y = -0.16;
  table.add(top, rim);
  scene.add(table);

  const pictures = new Map<string, THREE.Texture>();
  let picture: THREE.Texture | null = null;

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
      picture = pictures.get(url) ?? new THREE.TextureLoader().load(url);
      pictures.set(url, picture);
      scene.background = picture;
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
      camera.zoom = THREE.MathUtils.clamp(share * STAGE_ZOOM, 0.45, 1);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
    dispose() {
      disposeObject(scene);
    },
  };
}
