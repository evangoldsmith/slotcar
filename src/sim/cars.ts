// The car roster, loaded from the JSON files in data/cars/. Adding a car to
// the garage means adding a file here and a model in src/render/carModels/.

import ae86Json from '../../data/cars/ae86.json';
import busJson from '../../data/cars/bus.json';
import civicJson from '../../data/cars/civic-type-r.json';
import countachJson from '../../data/cars/countach.json';
import demoRacerJson from '../../data/cars/demo-racer.json';
import f40Json from '../../data/cars/f40.json';
import gtrJson from '../../data/cars/gtr.json';
import m3Json from '../../data/cars/m3.json';
import mustangJson from '../../data/cars/mustang.json';
import mx5Json from '../../data/cars/mx5.json';
import porsche911Json from '../../data/cars/911.json';
import supraJson from '../../data/cars/supra.json';
import { parseCarDefinition, type CarDefinition } from './carStats';

/** Every car, in garage order. */
export const CARS: readonly CarDefinition[] = [
  civicJson,
  busJson,
  mx5Json,
  ae86Json,
  m3Json,
  mustangJson,
  supraJson,
  gtrJson,
  countachJson,
  porsche911Json,
  f40Json,
  demoRacerJson,
].map(parseCarDefinition);

/** The cars the player can pick in the garage. */
export const GARAGE_CARS: readonly CarDefinition[] = CARS.filter((car) => car.inGarage);

export function getCar(id: string): CarDefinition {
  const car = CARS.find((c) => c.id === id);
  if (!car) throw new Error(`Unknown car "${id}"`);
  return car;
}

/** The car the player starts with. */
export const STARTER_CAR_ID = 'civic-type-r';
/** The original demo car, which the demo race's rival drives. */
export const DEMO_CAR_ID = 'demo-racer';
