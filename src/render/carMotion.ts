// Smooths a car's motion between simulation steps. A frame rarely lands
// exactly on a step, so drawing the latest step makes a car creep on some
// frames and leap on others. Instead each frame draws the car part-way from
// the step before to the latest one. This only shapes what is drawn: the race
// itself never sees it.

import type { CarState } from '../sim/car';
import { wrapAngle } from '../sim/math';
import type { Vec3 } from '../sim/vec';

export interface CarMotion {
  /** Remembers where the car is. Call just before each simulation step. */
  beforeStep(car: CarState): void;
  /**
   * The car as it should be drawn: 0 is the step before, 1 the latest. A car
   * just put back on the track, or a new race's car, is drawn where it is.
   */
  at(car: CarState, share: number): CarState;
}

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
/** Between two angles the short way round, radians. */
const mixAngle = (from: number, to: number, share: number) => from + wrapAngle(to - from) * share;

export function createCarMotion(): CarMotion {
  let source: CarState | null = null;
  let mode: CarState['mode'] = 'slotted';
  const position: Vec3 = { x: 0, y: 0, z: 0 };
  const rotation: Vec3 = { x: 0, y: 0, z: 0 };
  let heading = 0;
  let odometer = 0;
  let dropIn = 0;

  return {
    beforeStep(car) {
      source = car;
      mode = car.mode;
      Object.assign(position, car.position);
      Object.assign(rotation, car.rotation);
      heading = car.heading;
      odometer = car.odometer;
      dropIn = car.dropIn;
    },
    at(car, share) {
      const putBack = mode === 'tumbling' && car.mode === 'slotted';
      if (car !== source || putBack || share >= 1) return car;
      const travelled = car.odometer - odometer;
      return {
        ...car,
        position: {
          x: mix(position.x, car.position.x, share),
          y: mix(position.y, car.position.y, share),
          z: mix(position.z, car.position.z, share),
        },
        rotation: {
          x: mixAngle(rotation.x, car.rotation.x, share),
          y: mixAngle(rotation.y, car.rotation.y, share),
          z: mixAngle(rotation.z, car.rotation.z, share),
        },
        heading: mixAngle(heading, car.heading, share),
        // Counted back from the latest step, so crossing the line doesn't jump a lap.
        distance: car.distance - travelled * (1 - share),
        odometer: mix(odometer, car.odometer, share),
        dropIn: mix(dropIn, car.dropIn, share),
      };
    },
  };
}
