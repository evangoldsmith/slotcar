// Creates a model for each car in a race (and the ghost, if any) and, each
// frame, copies each car's simulated position and orientation onto its
// model. It only reads sim state.

import type * as THREE from 'three';
import type { CarState } from '../sim/car';
import type { CarPaint } from '../sim/carStats';
import { createCarModel, createGhostModel, type CarModel } from './carModels';
import { disposeObject } from './dispose';

export interface CarView {
  /** Moves the model to match the car. */
  update(car: CarState): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

function syncModel(model: CarModel, car: CarState): void {
  // Turn (y) first, then pitch about the car's own x, so a car facing any way climbs nose-up.
  model.root.rotation.order = 'YXZ';
  model.root.position.set(car.position.x, car.position.y, car.position.z);
  model.root.rotation.set(car.rotation.x, car.rotation.y, car.rotation.z);
  // Rolling without sliding: wheel angle = distance driven ÷ radius.
  for (const wheel of model.wheels) wheel.mesh.rotation.x = car.odometer / wheel.radius;
}

function viewOf(scene: THREE.Scene, model: CarModel): CarView {
  scene.add(model.root);
  return {
    update: (car) => syncModel(model, car),
    setVisible: (visible) => {
      model.root.visible = visible;
    },
    dispose: () => {
      scene.remove(model.root);
      disposeObject(model.root);
    },
  };
}

export function createCarView(scene: THREE.Scene, car: CarState, paint: CarPaint): CarView {
  const view = viewOf(scene, createCarModel(car.definition.model, paint));
  view.update(car);
  return view;
}

export function createGhostView(scene: THREE.Scene, car: CarState, paint: CarPaint): CarView {
  return viewOf(scene, createGhostModel(car.definition.model, paint));
}
