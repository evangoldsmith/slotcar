// Builds the right model for a car, in its paint, and makes translucent
// ghost copies of models for the test track's ghost lap.

import * as THREE from 'three';
import type { CarModelId, CarPaint } from '../../sim/carStats';
import { createCivicModel } from './civic';
import { createDemoCarModel } from './demoCar';
import { createM2Model } from './m2';
import type { CarModel } from './parts';
import { createPorsche911Model } from './porsche911';

export type { CarModel } from './parts';

/** Opacity of a ghost car. */
const GHOST_OPACITY = 0.38;

const BUILDERS: Record<CarModelId, (paint: CarPaint) => CarModel> = {
  civic: createCivicModel,
  m2: createM2Model,
  '911': createPorsche911Model,
  demo: createDemoCarModel,
};

export function createCarModel(model: CarModelId, paint: CarPaint): CarModel {
  return BUILDERS[model](paint);
}

/** A see-through version of a car that casts no shadow. */
export function createGhostModel(model: CarModelId, paint: CarPaint): CarModel {
  const ghost = createCarModel(model, paint);
  ghost.root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.castShadow = false;
    object.receiveShadow = false;
    const material = (object.material as THREE.Material).clone();
    (object.material as THREE.Material).dispose();
    material.transparent = true;
    material.opacity = GHOST_OPACITY;
    material.depthWrite = false;
    object.material = material;
  });
  return ghost;
}
