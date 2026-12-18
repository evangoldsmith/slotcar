// The plain city around a street circuit's map: a grid of blocks on the land
// outside the map square, each split into one to three buildings that grow
// taller further out. Only the renderer draws them; nothing in the race
// touches them, so they never come near the road (the map square holds the
// whole circuit and its own town).

import type { Footprint } from './footprint';
import { createRng } from './rng';
import { onLand, rectFootprint } from './town';
import { mapToWorld, type MapRect, type TrackData } from './trackData';

/** Walls rise this much above the top floor, units (as in the town). */
const WALL_TOP_EXTRA = 0.15;
/** Most buildings a block is split into. */
const MAX_LOTS = 3;
/** Gap between buildings sharing a block, map units. */
const LOT_GAP = 3;
/** Each building's walls are set back up to this far from its lot, map units. */
const MAX_SETBACK = 4;
/** Floors vary this much either side of the height for their distance. */
const FLOOR_SPREAD = 1.5;

export interface OutskirtBuilding extends Footprint {
  /** Wall height, units. */
  height: number;
  floors: number;
  color: string;
}

/** Map-unit corners of a rectangle grown by `margin` on every side. */
function corners([x, y, width, depth]: MapRect, margin: number): [number, number][] {
  return [
    [x - margin, y - margin],
    [x + width + margin, y - margin],
    [x - margin, y + depth + margin],
    [x + width + margin, y + depth + margin],
  ];
}

/** Every outskirt building, in a fixed order for the track's seed. Empty without outskirts. */
export function outskirtBuildings(data: TrackData): OutskirtBuilding[] {
  const town = data.scenery.town;
  const outskirts = town?.outskirts;
  if (!town || !outskirts) return [];
  const { reach, block, street, floors, colors, seed } = outskirts;
  const random = createRng(seed);
  const size = data.map.size;
  const cell = block + street;
  // The grid's streets line up with the street left around the map square.
  const origin = -street - block;
  const first = Math.floor((-reach - origin) / cell);
  const last = Math.ceil((size + reach - origin) / cell);
  const buildings: OutskirtBuilding[] = [];

  for (let row = first; row <= last; row++) {
    for (let column = first; column <= last; column++) {
      const x = origin + column * cell;
      const y = origin + row * cell;
      // Keep clear of the map square and the street around it.
      if (x + block > -street && x < size + street && y + block > -street && y < size + street) {
        continue;
      }
      const lot: MapRect = [x, y, block, block];
      const onShore = corners(lot, street / 2).every(([px, py]) =>
        onLand(data, mapToWorld(data, [px, py])),
      );
      // Draws are made for every block, kept or not, so one block never shifts another.
      const lots = 1 + Math.floor(random() * MAX_LOTS);
      const alongX = random() < 0.5;
      const draws = Array.from({ length: MAX_LOTS }, () => [random(), random(), random()]);
      if (!onShore) continue;

      // How far out the block is, as a share of the reach.
      const outX = Math.max(0, -x - block, x - size);
      const outY = Math.max(0, -y - block, y - size);
      const out = Math.min(1, Math.max(outX, outY) / reach);
      const lotLength = (block - LOT_GAP * (lots - 1)) / lots;
      for (let k = 0; k < lots; k++) {
        const [setback, rise, shade] = draws[k];
        const inset = setback * MAX_SETBACK;
        const start = k * (lotLength + LOT_GAP);
        const rect: MapRect = alongX
          ? [x + start + inset, y + inset, lotLength - inset * 2, block - inset * 2]
          : [x + inset, y + start + inset, block - inset * 2, lotLength - inset * 2];
        const storeys = Math.max(
          1,
          Math.round(floors[0] + (floors[1] - floors[0]) * out + (rise * 2 - 1) * FLOOR_SPREAD),
        );
        buildings.push({
          ...rectFootprint(data, rect),
          floors: storeys,
          height: storeys * town.floorHeight + WALL_TOP_EXTRA,
          color: colors[Math.floor(shade * colors.length)],
        });
      }
    }
  }
  return buildings;
}
