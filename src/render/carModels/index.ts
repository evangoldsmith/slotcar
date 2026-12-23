// Builds the right model for a car, in its paint and with its parts, and makes translucent
// ghost copies of models for the test track's ghost lap.

import * as THREE from 'three';
import type { Build, CarModelId, CarPaint } from '../../sim/carStats';
import { createAe86Model } from './ae86';
import { createBusModel } from './bus';
import { createCivicModel } from './civic';
import { createCountachModel } from './countach';
import { createDemoCarModel } from './demoCar';
import { createF40Model } from './f40';
import { createM3Model } from './m3';
import { createMiataModel } from './miata';
import { createMustangModel } from './mustang';
import { mergeParts } from './mergeParts';
import type { CarModel } from './parts';
import { applyPartLooks } from './partLooks';
import { createPorsche911Model } from './porsche911';
import { createSkylineModel } from './skyline';
import { createSupraModel } from './supra';

export type { CarModel } from './parts';

/** Opacity of a ghost car. */
const GHOST_OPACITY = 0.38;

const BUILDERS: Record<CarModelId, (paint: CarPaint) => CarModel> = {
  civic: createCivicModel,
  miata: createMiataModel,
  m3: createM3Model,
  skyline: createSkylineModel,
  '911': createPorsche911Model,
  f40: createF40Model,
  ae86: createAe86Model,
  mustang: createMustangModel,
  supra: createSupraModel,
  countach: createCountachModel,
  bus: createBusModel,
  demo: createDemoCarModel,
};

/** The car in its paint, with the look of any fitted parts. */
export function createCarModel(model: CarModelId, paint: CarPaint, build: Build = {}): CarModel {
  const car = BUILDERS[model](paint);
  applyPartLooks(car, build, paint);
  mergeParts(car);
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
