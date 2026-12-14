// The paint palette and each car's chosen paint. Choices last for this visit;
// saving them between visits comes with save data in M5.

import type { CarDefinition, CarPaint } from '../sim/carStats';

/** The 12 body and accent colors offered in the garage. */
export const PALETTE: readonly { name: string; color: string }[] = [
  { name: 'Championship white', color: '#f4f1ea' },
  { name: 'Silver', color: '#9aa3ad' },
  { name: 'Ink black', color: '#1d2433' },
  { name: 'Racing red', color: '#ff4d4d' },
  { name: 'Guards red', color: '#e63946' },
  { name: 'Orange', color: '#ff8c42' },
  { name: 'Yellow', color: '#ffd23f' },
  { name: 'Lime', color: '#7bd389' },
  { name: 'Teal', color: '#2a9d8f' },
  { name: 'Blue', color: '#3a7bff' },
  { name: 'Purple', color: '#9b6bff' },
  { name: 'Pink', color: '#ff7eb6' },
];

export interface PaintStore {
  get(car: CarDefinition): CarPaint;
  set(car: CarDefinition, paint: CarPaint): void;
}

export function createPaintStore(): PaintStore {
  const paints = new Map<string, CarPaint>();
  return {
    get: (car) => ({ ...(paints.get(car.id) ?? car.defaultPaint) }),
    set: (car, paint) => {
      paints.set(car.id, { ...paint });
    },
  };
}

export function samePaint(a: CarPaint, b: CarPaint): boolean {
  return a.body === b.body && a.accent === b.accent && a.number === b.number;
}
