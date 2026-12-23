// Creates a model for each car in a race (and the ghost, if any) and, each
// frame, copies each car's simulated position and orientation onto its
// model. Inside a tunnel a car's colors dim. Where shadows aren't redrawn every
// frame, a car gets a soft spot on the ground instead. It only reads sim state.

import * as THREE from 'three';
import type { CarState } from '../sim/car';
import type { CarPaint } from '../sim/carStats';
import { createCarModel, createGhostModel, type CarModel } from './carModels';
import { disposeObject } from './dispose';
import type { ShadowMode } from './graphics';
import { createGroundSpot } from './groundSpot';

/** A car's brightness under a tunnel's roof, and how long it takes to dim or brighten, seconds. */
const TUNNEL_SHADE = 0.6;
const SHADE_FADE_SECONDS = 0.2;

export interface CarView {
  /** Moves the model to match the car. */
  update(car: CarState): void;
  /** Eases the car's brightness toward its tunnel shade (inside) or full (outside). */
  shade(inTunnel: boolean, dt: number): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

function syncModel(model: CarModel, car: CarState, size = 1): void {
  // Turn (y) first, then pitch about the car's own x, so a car facing any way climbs nose-up.
  model.root.rotation.order = 'YXZ';
  model.root.position.set(car.position.x, car.position.y, car.position.z);
  model.root.rotation.set(car.rotation.x, car.rotation.y, car.rotation.z);
  // Rolling without sliding: wheel angle = distance driven ÷ radius.
  for (const wheel of model.wheels) {
    wheel.mesh.rotation.x = car.odometer / (wheel.radius * size);
  }
}

/** Gives the model its own copy of each material and remembers each one's color. */
function ownColors(model: CarModel): { color: THREE.Color; base: THREE.Color }[] {
  const colors: { color: THREE.Color; base: THREE.Color }[] = [];
  const copies = new Map<THREE.Material, THREE.Material>();
  model.root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials: THREE.Material[] = Array.isArray(object.material)
      ? object.material
      : [object.material];
    const owned = materials.map((material) => {
      let copy = copies.get(material);
      if (!copy) {
        copy = material.clone();
        copies.set(material, copy);
        if ('color' in copy && copy.color instanceof THREE.Color) {
          colors.push({ color: copy.color, base: copy.color.clone() });
        }
      }
      return copy;
    });
    object.material = Array.isArray(object.material) ? owned : owned[0];
  });
  return colors;
}

function viewOf(scene: THREE.Scene, model: CarModel, size = 1): CarView {
  model.root.scale.setScalar(size);
  scene.add(model.root);
  let colors: { color: THREE.Color; base: THREE.Color }[] | null = null;
  let brightness = 1;
  return {
    update: (car) => syncModel(model, car, size),
    shade(inTunnel, dt) {
      const target = inTunnel ? TUNNEL_SHADE : 1;
      if (brightness === target) return;
      // Copies are only made the first time a car enters a tunnel.
      colors ??= ownColors(model);
      const step = ((1 - TUNNEL_SHADE) / SHADE_FADE_SECONDS) * dt;
      brightness =
        target < brightness
          ? Math.max(target, brightness - step)
          : Math.min(target, brightness + step);
      for (const { color, base } of colors) color.copy(base).multiplyScalar(brightness);
    },
    setVisible: (visible) => {
      model.root.visible = visible;
    },
    dispose: () => {
      scene.remove(model.root);
      disposeObject(model.root);
    },
  };
}

/**
 * The view of a racing car. `groundHeight` gives the ground's height where a
 * tumbling car is, for the spot under it. `size` is 1 for a full-size car.
 */
export function createCarView(
  scene: THREE.Scene,
  car: CarState,
  paint: CarPaint,
  shadows: ShadowMode = 'live',
  groundHeight: (x: number, z: number) => number = () => 0,
  size = 1,
): CarView {
  const model = createCarModel(car.definition.model, paint, car.definition.build);
  const view = viewOf(scene, model, size);
  view.update(car);
  if (shadows === 'live') return view;
  // A shadow drawn once would stay behind when the car drives off.
  model.root.traverse((object) => (object.castShadow = false));
  const spot = createGroundSpot(scene, groundHeight, size);
  spot.update(car);
  return {
    ...view,
    update(next) {
      view.update(next);
      spot.update(next);
    },
    dispose() {
      view.dispose();
      spot.dispose();
    },
  };
}

export function createGhostView(scene: THREE.Scene, car: CarState, paint: CarPaint): CarView {
  return viewOf(scene, createGhostModel(car.definition.model, paint, car.definition.build));
}
