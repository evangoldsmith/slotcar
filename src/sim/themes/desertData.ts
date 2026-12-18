// Desert Canyon Run's scenery fields in the track file: the canyon's rings
// of buttes, the mesas, the rock arch, the dry riverbed, cacti, boulders and
// tumbleweeds, the areas scattered props keep out of, and the diner.

import type { MapPoint } from '../path';
import type { Json, JsonReader, Rect } from './jsonReader';

/** One ring of buttes around the map. */
export interface CanyonRing {
  /** Distance in from the map's edge (negative: outside it), map units. */
  inset: number;
  /** Spacing of the buttes along the ring, map units. */
  step: number;
  /** Typical butte radius, units. */
  size: number;
  /** Lowest and highest butte, units. */
  height: [number, number];
}

export interface DesertScenery {
  rockColors: string[];
  rockCap: string;
  canyon: { seed: number; clearance: number; rings: CanyonRing[] };
  /** Flat-topped buttes inside the course; radii are half-sizes in map units, height in units. */
  mesas: { center: MapPoint; radii: MapPoint; height: number }[];
  /** The rock arch over the road: `span` between its feet in map units, heights in units. */
  arch: { at: MapPoint; span: number; pillarHeight: number; thickness: number } | null;
  riverbed: { path: string; width: number; color: string } | null;
  cacti: { fixed: MapPoint[]; count: number; seed: number };
  boulders: { count: number; seed: number };
  tumbleweeds: { count: number; seed: number };
  /** Scattered props stay out of these map rectangles. */
  keepOut: Rect[];
  /** The roadside diner: `size` is its footprint in map units. */
  diner: { center: MapPoint; size: MapPoint; sign: string; waterTower: boolean } | null;
}

export function parseDesertScenery(s: Json, r: JsonReader): DesertScenery {
  const canyon = r.object(s.canyon, 'scenery.canyon');
  const arch = s.arch === undefined ? null : r.object(s.arch, 'scenery.arch');
  const riverbed = s.riverbed === undefined ? null : r.object(s.riverbed, 'scenery.riverbed');
  const cacti = r.object(s.cacti, 'scenery.cacti');
  const randomCacti = r.object(cacti.random, 'scenery.cacti.random');
  const scatter = (value: unknown, field: string) => {
    const o = r.object(value, field);
    return {
      count: r.number(o.count, `${field}.count`, 0),
      seed: r.number(o.seed, `${field}.seed`),
    };
  };
  const diner = s.diner === undefined ? null : r.object(s.diner, 'scenery.diner');
  return {
    rockColors: r.colors(s.rockColors, 'scenery.rockColors', 3),
    rockCap: r.string(s.rockCap, 'scenery.rockCap'),
    canyon: {
      seed: r.number(canyon.seed, 'scenery.canyon.seed'),
      clearance: r.number(canyon.clearance, 'scenery.canyon.clearance', 0),
      rings: r.list(canyon.rings, 'scenery.canyon.rings').map((ring, i) => {
        const field = `scenery.canyon.rings[${i}]`;
        const height = r.point(ring.height, `${field}.height`);
        return {
          inset: r.number(ring.inset, `${field}.inset`),
          step: r.number(ring.step, `${field}.step`, 1),
          size: r.number(ring.size, `${field}.size`, 0.1),
          height: [height[0], height[1]],
        };
      }),
    },
    mesas: r.list(s.mesas, 'scenery.mesas').map((mesa, i) => ({
      center: r.point(mesa.center, `scenery.mesas[${i}].center`),
      radii: r.point(mesa.radii, `scenery.mesas[${i}].radii`),
      height: r.number(mesa.height, `scenery.mesas[${i}].height`, 0.1),
    })),
    arch: arch && {
      at: r.point(arch.at, 'scenery.arch.at'),
      span: r.number(arch.span, 'scenery.arch.span', 1),
      pillarHeight: r.number(arch.pillarHeight, 'scenery.arch.pillarHeight', 0.1),
      thickness: r.number(arch.thickness, 'scenery.arch.thickness', 0.1),
    },
    riverbed: riverbed && {
      path: r.string(riverbed.path, 'scenery.riverbed.path'),
      width: r.number(riverbed.width, 'scenery.riverbed.width', 0.1),
      color: r.string(riverbed.color, 'scenery.riverbed.color'),
    },
    cacti: {
      fixed: r.points(cacti.fixed, 'scenery.cacti.fixed'),
      count: r.number(randomCacti.count, 'scenery.cacti.random.count', 0),
      seed: r.number(randomCacti.seed, 'scenery.cacti.random.seed'),
    },
    boulders: scatter(s.boulders, 'scenery.boulders'),
    tumbleweeds: scatter(s.tumbleweeds, 'scenery.tumbleweeds'),
    keepOut: r.rects(s.keepOut, 'scenery.keepOut'),
    diner: diner && {
      center: r.point(diner.center, 'scenery.diner.center'),
      size: r.point(diner.size, 'scenery.diner.size'),
      sign: r.string(diner.sign, 'scenery.diner.sign'),
      waterTower: diner.waterTower === true,
    },
  };
}
