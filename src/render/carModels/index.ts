// Builds the right model for a car, in its paint and with its parts, and makes translucent
// ghost copies of models for the test track's ghost lap.

import * as THREE from 'three';
import type { Build, CarModelId, CarPaint } from '../../sim/carStats';
import { createCivicModel } from './civic';
import { createDemoCarModel } from './demoCar';
import { createM3Model } from './m3';
import type { CarModel } from './parts';
import { applyPartLooks } from './partLooks';
import { createPorsche911Model } from './porsche911';

export type { CarModel } from './parts';

/** Opacity of a ghost car. */
const GHOST_OPACITY = 0.38;

const BUILDERS: Record<CarModelId, (paint: CarPaint) => CarModel> = {
  civic: createCivicModel,
  m3: createM3Model,
  '911': createPorsche911Model,
  demo: createDemoCarModel,
};

/** The car in its paint, with the look of any fitted parts. */
export function createCarModel(model: CarModelId, paint: CarPaint, build: Build = {}): CarModel {
  const car = BUILDERS[model](paint);
  applyPartLooks(car, build, paint);
  return car;
}

/** A see-through version of a car that casts no shadow. */
export function createGhostModel(model: CarModelId, paint: CarPaint, build: Build = {}): CarModel {
  const ghost = createCarModel(model, paint, build);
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
