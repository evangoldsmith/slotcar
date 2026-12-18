// Side-profile icons of the cars for the menus. They are rendered from the 3D
// car models in their default paint (see docs/m5-notes.md), at 1x and 3x for
// high-DPI screens.

import type { CarDefinition, CarModelId } from '../sim/carStats';
import civic from './images/cars/car-civic.png';
import civic3x from './images/cars/car-civic@3x.png';
import m3 from './images/cars/car-m3.png';
import m3x3 from './images/cars/car-m3@3x.png';
import porsche911 from './images/cars/car-911.png';
import porsche911x3 from './images/cars/car-911@3x.png';
import f40 from './images/cars/car-f40.png';
import f40x3 from './images/cars/car-f40@3x.png';
import miata from './images/cars/car-miata.png';
import miata3x from './images/cars/car-miata@3x.png';
import skyline from './images/cars/car-skyline.png';
import skyline3x from './images/cars/car-skyline@3x.png';

/** The icons' size at 1x, pixels. */
const ICON_WIDTH = 320;
const ICON_HEIGHT = 112;

const ICONS: Partial<Record<CarModelId, { src: string; src3x: string }>> = {
  civic: { src: civic, src3x: civic3x },
  m3: { src: m3, src3x: m3x3 },
  '911': { src: porsche911, src3x: porsche911x3 },
  miata: { src: miata, src3x: miata3x },
  skyline: { src: skyline, src3x: skyline3x },
  f40: { src: f40, src3x: f40x3 },
};

/** The car's icon as an image, or an empty box for a car without one. */
export function carIcon(car: CarDefinition): HTMLElement {
  const box = document.createElement('div');
  box.className = 'car-art';
  const icon = ICONS[car.model];
  if (!icon) return box;
  const image = document.createElement('img');
  image.src = icon.src;
  image.srcset = `${icon.src3x} 3x`;
  image.width = ICON_WIDTH;
  image.height = ICON_HEIGHT;
  image.alt = '';
  image.draggable = false;
  box.append(image);
  return box;
}
