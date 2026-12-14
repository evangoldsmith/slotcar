// Creates the two car models and, each frame, copies each car's simulated
// position and orientation onto its model. It only reads sim state.

import type * as THREE from 'three';
import type { CarState } from '../sim/car';
import type { Race } from '../sim/race';
import { createDemoCarModel, type CarModel } from './carModels/demoCar';

const PLAYER_COLOR = 0xff4d4d;
const PLAYER_NUMBER = 7;
const RIVAL_COLOR = 0x3a7bff;
const RIVAL_NUMBER = 3;

export interface CarViews {
  /** Moves both models to match the race. */
  update(race: Race): void;
}

function syncModel(model: CarModel, car: CarState): void {
  model.root.position.set(car.position.x, car.position.y, car.position.z);
  model.root.rotation.set(car.rotation.x, car.rotation.y, car.rotation.z);
  // Rolling without sliding: wheel angle = distance driven ÷ radius.
  for (const wheel of model.wheels) wheel.mesh.rotation.x = car.odometer / wheel.radius;
}

export function createCarViews(scene: THREE.Scene): CarViews {
  const player = createDemoCarModel(PLAYER_COLOR, PLAYER_NUMBER);
  const rival = createDemoCarModel(RIVAL_COLOR, RIVAL_NUMBER);
  scene.add(player.root, rival.root);
  return {
    update(race) {
      syncModel(player, race.player);
      rival.root.visible = race.rival !== null;
      if (race.rival) syncModel(rival, race.rival);
    },
  };
}
