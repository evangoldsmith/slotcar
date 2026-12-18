// Theme Park's scenery fields in the track file: the paved plaza, the rides
// (carousel, Ferris wheel, roller coaster, drop tower, bumper cars), the
// stands, the entrance, the park fence, the lines of standing fans and the
// woods outside. Points and rectangles are in map units; heights in units.

import type { MapPoint } from '../path';
import type { Json, JsonReader, Rect } from './jsonReader';

export interface FairgroundScenery {
  paving: string[];
  plaza: { center: MapPoint; radius: number } | null;
  carousel: {
    center: MapPoint;
    radius: number;
    /** Turning speed, radians per second. */
    spin: number;
    horses: { outer: number; inner: number; bob: number };
    canopy: string[];
    valance: string[];
  } | null;
  ferrisWheel: {
    center: MapPoint;
    radius: number;
    hubHeight: number;
    gondolas: number;
    spin: number;
    rim: string;
  } | null;
  coaster: {
    path: string;
    hills: { base: number; big: number; small: number };
    minHeightOverTrack: number;
    rails: string;
    supports: string;
    trainCars: number;
    /** Share of the loop the train covers per second on the level. */
    speed: number;
  } | null;
  dropTower: { center: MapPoint; height: number; seats: number; cycleSeconds: number } | null;
  bumperCars: { rect: Rect; cars: number } | null;
  foodStands: { at: MapPoint; label: string; color: string }[];
  entrance: { at: MapPoint; sign: string } | null;
  balloons: { at: MapPoint } | null;
  trees: MapPoint[];
  lamps: MapPoint[];
  benches: { at: MapPoint; turn: number }[];
  paths: [MapPoint, MapPoint][];
  /** The park's boundary fence: `inset` from the map's edge, a post every `spacing`, open in `gaps`. */
  fence: { inset: number; spacing: number; gaps: Rect[] } | null;
  /** Lines of standing fans outside the fence, from one map point to another. */
  fanLines: [MapPoint, MapPoint][];
  /** Random trees in `area` but outside `exclude`. */
  outerTrees: { count: number; seed: number; area: Rect; exclude: Rect } | null;
}

export function parseFairgroundScenery(s: Json, r: JsonReader): FairgroundScenery {
  const optional = (value: unknown, field: string) =>
    value === undefined ? null : r.object(value, field);
  const pairs = (value: unknown, field: string): [MapPoint, MapPoint][] => {
    if (value === undefined) return [];
    if (!Array.isArray(value)) r.fail(field, 'must be a list of [from, to]');
    return (value as unknown[]).map((pair, i) => {
      const points = r.points(pair, `${field}[${i}]`);
      if (points.length !== 2) r.fail(`${field}[${i}]`, 'must be [from, to]');
      return [points[0], points[1]];
    });
  };
  const plaza = optional(s.plaza, 'scenery.plaza');
  const carousel = optional(s.carousel, 'scenery.carousel');
  const horses = carousel ? r.object(carousel.horses, 'scenery.carousel.horses') : null;
  const wheel = optional(s.ferrisWheel, 'scenery.ferrisWheel');
  const coaster = optional(s.coaster, 'scenery.coaster');
  const hills = coaster ? r.object(coaster.hills, 'scenery.coaster.hills') : null;
  const tower = optional(s.dropTower, 'scenery.dropTower');
  const bumper = optional(s.bumperCars, 'scenery.bumperCars');
  const entrance = optional(s.entrance, 'scenery.entrance');
  const balloons = optional(s.balloons, 'scenery.balloons');
  const fence = optional(s.fence, 'scenery.fence');
  const outer = optional(s.outerTrees, 'scenery.outerTrees');
  return {
    paving: r.colors(s.paving, 'scenery.paving', 2),
    plaza: plaza && {
      center: r.point(plaza.center, 'scenery.plaza.center'),
      radius: r.number(plaza.radius, 'scenery.plaza.radius', 1),
    },
    carousel: carousel &&
      horses && {
        center: r.point(carousel.center, 'scenery.carousel.center'),
        radius: r.number(carousel.radius, 'scenery.carousel.radius', 1),
        spin: r.number(carousel.spin, 'scenery.carousel.spin'),
        horses: {
          outer: r.number(horses.outer, 'scenery.carousel.horses.outer', 0),
          inner: r.number(horses.inner, 'scenery.carousel.horses.inner', 0),
          bob: r.number(horses.bob, 'scenery.carousel.horses.bob', 0),
        },
        canopy: r.colors(carousel.canopy, 'scenery.carousel.canopy', 2),
        valance: r.colors(carousel.valance, 'scenery.carousel.valance', 2),
      },
    ferrisWheel: wheel && {
      center: r.point(wheel.center, 'scenery.ferrisWheel.center'),
      radius: r.number(wheel.radius, 'scenery.ferrisWheel.radius', 1),
      hubHeight: r.number(wheel.hubHeight, 'scenery.ferrisWheel.hubHeight', 1),
      gondolas: r.number(wheel.gondolas, 'scenery.ferrisWheel.gondolas', 1),
      spin: r.number(wheel.spin, 'scenery.ferrisWheel.spin'),
      rim: r.string(wheel.rim, 'scenery.ferrisWheel.rim'),
    },
    coaster: coaster &&
      hills && {
        path: r.string(coaster.path, 'scenery.coaster.path'),
        hills: {
          base: r.number(hills.base, 'scenery.coaster.hills.base', 0),
          big: r.number(hills.big, 'scenery.coaster.hills.big', 0),
          small: r.number(hills.small, 'scenery.coaster.hills.small', 0),
        },
        minHeightOverTrack: r.number(
          coaster.minHeightOverTrack,
          'scenery.coaster.minHeightOverTrack',
          0,
        ),
        rails: r.string(coaster.rails, 'scenery.coaster.rails'),
        supports: r.string(coaster.supports, 'scenery.coaster.supports'),
        trainCars: r.number(coaster.trainCars, 'scenery.coaster.trainCars', 1),
        speed: r.number(coaster.speed, 'scenery.coaster.speed', 0),
      },
    dropTower: tower && {
      center: r.point(tower.center, 'scenery.dropTower.center'),
      height: r.number(tower.height, 'scenery.dropTower.height', 5),
      seats: r.number(tower.seats, 'scenery.dropTower.seats', 1),
      cycleSeconds: r.number(tower.cycleSeconds, 'scenery.dropTower.cycleSeconds', 12),
    },
    bumperCars: bumper && {
      rect: r.rect(bumper.rect, 'scenery.bumperCars.rect'),
      cars: r.number(bumper.cars, 'scenery.bumperCars.cars', 0),
    },
    foodStands: r.list(s.foodStands, 'scenery.foodStands').map((stand, i) => ({
      at: r.point(stand.at, `scenery.foodStands[${i}].at`),
      label: r.string(stand.label, `scenery.foodStands[${i}].label`),
      color: r.string(stand.color, `scenery.foodStands[${i}].color`),
    })),
    entrance: entrance && {
      at: r.point(entrance.at, 'scenery.entrance.at'),
      sign: r.string(entrance.sign, 'scenery.entrance.sign'),
    },
    balloons: balloons && { at: r.point(balloons.at, 'scenery.balloons.at') },
    trees: r.points(s.trees, 'scenery.trees'),
    lamps: r.points(s.lamps, 'scenery.lamps'),
    benches: r.list(s.benches, 'scenery.benches').map((bench, i) => ({
      at: r.point(bench.at, `scenery.benches[${i}].at`),
      turn: r.numberOr(bench.turn, `scenery.benches[${i}].turn`, 0),
    })),
    paths: pairs(s.paths, 'scenery.paths'),
    fence: fence && {
      inset: r.number(fence.inset, 'scenery.fence.inset'),
      spacing: r.number(fence.spacing, 'scenery.fence.spacing', 1),
      gaps: r.rects(fence.gaps, 'scenery.fence.gaps'),
    },
    fanLines: pairs(s.fanLines, 'scenery.fanLines'),
    outerTrees: outer && {
      count: r.number(outer.count, 'scenery.outerTrees.count', 0),
      seed: r.number(outer.seed, 'scenery.outerTrees.seed'),
      area: r.rect(outer.area, 'scenery.outerTrees.area'),
      exclude: r.rect(outer.exclude, 'scenery.outerTrees.exclude'),
    },
  };
}
