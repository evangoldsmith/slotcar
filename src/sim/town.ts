// The town around a street circuit, in world units: each building's footprint
// and height (the hotel last), the pool, and whether a point is on land or
// out in the harbor. Scenery placement, validate-tracks and the renderer all
// read the town from here. See docs/handoff-harbor.md.

import type { Footprint } from './footprint';
import { mapToWorld, type MapRect, type TrackData } from './trackData';
import type { Vec2 } from './vec';

/** Walls rise this much above the top floor, units. */
const WALL_TOP_EXTRA = 0.15;

export interface TownBuilding extends Footprint {
  /** Wall height, units. */
  height: number;
  floors: number;
  color: string;
  roof: 'flat' | 'pitched';
  isHotel: boolean;
}

/** A map rectangle as an unturned footprint anchored at its middle, world. */
export function rectFootprint(data: TrackData, [x, y, width, depth]: MapRect): Footprint {
  const scale = data.map.scale;
  const at = mapToWorld(data, [x + width / 2, y + depth / 2]);
  return {
    at,
    turn: 0,
    minX: (-width / 2) * scale,
    maxX: (width / 2) * scale,
    minZ: (-depth / 2) * scale,
    maxZ: (depth / 2) * scale,
  };
}

/** Every building of the town, the hotel last. Empty for tracks without a town. */
export function townBuildings(data: TrackData): TownBuilding[] {
  const town = data.scenery.town;
  if (!town) return [];
  const height = (floors: number) => floors * town.floorHeight + WALL_TOP_EXTRA;
  const buildings: TownBuilding[] = town.buildings.map((b) => ({
    ...rectFootprint(data, b.rect),
    height: height(b.floors),
    floors: b.floors,
    color: b.color,
    roof: b.roof,
    isHotel: false,
  }));
  if (town.hotel) {
    buildings.push({
      ...rectFootprint(data, town.hotel.rect),
      height: height(town.hotel.floors),
      floors: town.hotel.floors,
      color: town.hotel.color,
      roof: 'flat',
      isHotel: true,
    });
  }
  return buildings;
}

/** The pool's footprint, or null. */
export function poolFootprint(data: TrackData): Footprint | null {
  const pool = data.scenery.town?.pool;
  return pool ? rectFootprint(data, pool.rect) : null;
}

/** True if a world point is on the town's land (always true without a town). */
export function onLand(data: TrackData, at: Vec2): boolean {
  const polygon = data.scenery.town?.land.polygon;
  if (!polygon) return true;
  const half = data.map.size / 2;
  const x = at.x / data.map.scale + half;
  const y = at.z / data.map.scale + half;
  // Even-odd ray casting.
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
