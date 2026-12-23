// The track JSON format (data/tracks/*.json) and its loader. A track is drawn
// on a 720 x 720 map in map units and converted to world units with
// world = (map - size / 2) * scale. See docs/handoff-pinewood.md,
// docs/handoff-summit.md and docs/handoff-harbor.md.

import type { MapPoint } from './path';
import { parseDesertScenery, type DesertScenery } from './themes/desertData';
import { parseFairgroundScenery, type FairgroundScenery } from './themes/fairgroundData';
import { createJsonReader } from './themes/jsonReader';
import { parseLivingRoomScenery, type LivingRoomScenery } from './themes/livingRoomData';

export type TrackTheme =
  'park' | 'woods' | 'mountain' | 'city' | 'desert' | 'living' | 'fairground';
const THEMES: readonly TrackTheme[] = [
  'park',
  'woods',
  'mountain',
  'city',
  'desert',
  'living',
  'fairground',
];
/**
 * Wood (Pinewood), stone (Summit), concrete (Harbor), a wooden trestle
 * (Desert), a ramp on stacks of books (Living Room) or painted in
 * `crossover.color` (Theme Park).
 */
export type BridgeStyle = 'wood' | 'stone' | 'concrete' | 'trestle' | 'books' | 'painted';
const BRIDGE_STYLES: readonly BridgeStyle[] = [
  'wood',
  'stone',
  'concrete',
  'trestle',
  'books',
  'painted',
];
export type HorizonStyle = 'woods' | 'mountain' | 'city' | 'desert' | 'none';
const HORIZONS: readonly HorizonStyle[] = ['woods', 'mountain', 'city', 'desert', 'none'];

export interface CrossoverData {
  /** Map point where the track crosses itself. */
  at: MapPoint;
  /** Map direction of the road that goes over the bridge. */
  upperHeading: MapPoint;
  /** Bridge height above the ground at the crossing, units. */
  height: number;
  /** Ramp length either side of the crossing, map units along the track. */
  ramp: number;
  /** Small lift for the lower road, units. */
  lowerRaise: number;
  /** The lower road's lift ramps over this distance either side, map units along the track. */
  lowerRamp: number;
  style: BridgeStyle;
  /** Deck, parapet and pillar color for the painted style. */
  color: string | null;
}

/**
 * A bump in the road's height: `height` × smoothstep(1 − d / (length × scale)),
 * where d is the distance along the road from the sample nearest `at`.
 */
export interface CrestData {
  at: MapPoint;
  /** Height at the top, units. */
  height: number;
  /** Half-length along the road, map units. */
  length: number;
  /** The road climbs over a rock ridge here. */
  rock: boolean;
  /** A warning sign stands beside the road before the crest. */
  sign: boolean;
}

/** Where the road's base height comes from. */
export interface ElevationData {
  /** 'flat': height 0. 'terrain': the terrain's natural height under the centerline. */
  source: 'flat' | 'terrain';
  /** Smoothing of that base height, ± samples. */
  presmooth: number;
  /** Steepest grade the road's base height may have, rise over run, or null for no limit. */
  maxGrade: number | null;
}

/** A mountain's height field (see terrain.ts). */
export interface TerrainData {
  /** The main mountain: a Gaussian hill. `spread` is in map units. */
  mountain: { center: MapPoint; height: number; spread: MapPoint };
  /** Small rolling bumps everywhere, world units: amplitude × sin(fx·x) × cos(fz·z). */
  ripple: { amplitude: number; frequency: MapPoint };
  /** Surrounding peaks, world units: [x, z, height, radius]. */
  peaks: [number, number, number, number][];
  /** The flat ledge cut for the road: extra width past the road's half-width, drop below the road, blend distance, units. */
  shelf: { extraWidth: number; drop: number; blend: number };
  mesh: {
    inner: { size: number; segments: number };
    outer: { size: number; segments: number; lower: number };
  };
  colors: {
    low: string;
    grass: string;
    scrub: string;
    rock: string;
    steep: string;
    snow: string;
    /** Height bands: low below [0], grass below [1], scrub below [2], rock below [3], snow above. */
    bands: [number, number, number, number];
    snowAbove: number;
    /** Faces whose normal's y is below this are steep rock. */
    steepNormalY: number;
    outerGround: string;
  };
}

/** Walls along both edges of a street circuit (not on a raised overpass, which has parapets). */
export interface BarrierData {
  /** Distance of each wall from the centerline, units. */
  offset: number;
  /** Wall height above the road, units. */
  height: number;
  /** Length of each red or white stripe, units. */
  stripe: number;
}

/** Paved ribbons beside the road on both sides (not on a raised overpass). */
export interface SidewalkData {
  /** Inner and outer distance from the centerline, units. */
  from: number;
  to: number;
  color: string;
}

/**
 * A covered stretch of road. 'box' (Harbor): a straight concrete tunnel
 * between its two ends, on the lower road under the crossover. 'rock'
 * (Desert): a tunnel bored through a rock outcrop that follows the road
 * between the samples nearest its two ends, wherever they are.
 */
export interface TunnelData {
  style: 'box' | 'rock';
  /** Map points at the tunnel's two ends, on the lower road. */
  from: MapPoint;
  to: MapPoint;
  /** Distance of each wall from the tunnel's axis, units. */
  halfWidth: number;
  wallHeight: number;
  roofThickness: number;
  /** Echo the player's motor while inside. */
  echo: boolean;
}

/** A map-units rectangle: [x, y, width, height], y growing down the map. */
export type MapRect = [number, number, number, number];

export interface BuildingData {
  rect: MapRect;
  color: string;
  floors: number;
  roof: 'flat' | 'pitched';
}

/** A street circuit's town: land and sea, buildings and the waterfront. */
export interface TownData {
  /** Land polygon, map units; the rest is water. */
  land: { polygon: MapPoint[]; paving: string; quay: string };
  water: { color: string; level: number };
  buildings: BuildingData[];
  /** Height of one floor, units. */
  floorHeight: number;
  awningColors: string[];
  hotel: { rect: MapRect; color: string; floors: number; sign: string; signColor: string } | null;
  pool: { rect: MapRect } | null;
  palms: MapPoint[];
  lamps: MapPoint[];
  yachts: { at: MapPoint; rotation: number }[];
  /** Café tables with umbrellas. */
  cafes: MapPoint[];
  /** Fans standing on flat roofs, along the edge nearest the road: building indices. */
  rooftopFans: number[];
  /** Lamps and small trees placed along the sidewalks, every `spacing` units, `offset` from the centerline. */
  streetFurniture: { spacing: number; offset: number; treeShare: number; seed: number } | null;
  /** Small boats moored along the quay. */
  boats: { count: number; seed: number } | null;
  /** Plain city blocks filling the land around the map. */
  outskirts: OutskirtsData | null;
}

/**
 * Plain city blocks filling the land outside the map, map units: a grid of
 * `block`-wide blocks with `street` between them, out to `reach` past the map's
 * edge. Floors rise from `floors[0]` beside the map to `floors[1]` at the reach.
 */
export interface OutskirtsData {
  reach: number;
  block: number;
  street: number;
  floors: MapPoint;
  colors: string[];
  seed: number;
}

/** Validation limits that differ per track. */
export interface TrackRules {
  /** Tightest raw lane radius allowed, units. */
  minRadius: number;
  /** Steepest lane grade allowed, percent. */
  maxGradePct: number;
  /** Lowest speed at which a crest may lift a car off the road, units/s (default 30). */
  minCrestLiftSpeed: number;
  /** Share the lane lengths may differ by, if not the usual TRACK_RULES.laneLengthBalance. */
  laneLengthBalance: number | null;
}

/** The track's border runs this far past the road's edge; barriers stand on its outer edge, units. */
const DEFAULT_BORDER_WIDTH = 1;
/** A tunnel's walls stand this far past the road's edge unless the track says, units. */
const DEFAULT_TUNNEL_SIDE_ROOM = 1.3;

/** Share of random trees that are pines when a track does not say. */
const DEFAULT_PINE_SHARE = 0.6;

/** Crest lift speed every track must reach unless its rules say otherwise, units/s. */
export const DEFAULT_MIN_CREST_LIFT_SPEED = 30;

export interface SceneryData {
  ground: string;
  /** The weather station's hut and mast. */
  weatherStation?: { at: MapPoint };
  /** Scattered rocks, only where the ground is at least minHeight. */
  rocks?: { count: number; seed: number; span: number; minHeight: number; clearance: number };
  lake?: { center: MapPoint; radii: MapPoint };
  /**
   * Seated stands. `turn` is degrees, counterclockwise seen from above; at 0
   * the fans face map up. `roof` puts the stand on a town building's flat
   * roof (its index), else it stands on the ground.
   */
  grandstands: { center: MapPoint; width: number; turn: number; roof: number | null }[];
  /** The pit garage and lane, anchored at the garage front; `turn` as for grandstands. */
  pits?: { center: MapPoint; width: number; turn: number };
  /**
   * Standing fans behind a fence that follows the road from near one map
   * point to near another, at the first point's distance and side. With
   * `fence` false they stand behind the track's own barrier instead.
   */
  crowds: { from: MapPoint; to: MapPoint; fence: boolean }[];
  flags: MapPoint[];
  /** A row of parked cars starting at `at`, `turn` degrees as above. */
  parkedCars: { at: MapPoint; count: number; turn: number }[];
  pines: MapPoint[];
  oaks: MapPoint[];
  hayBales: MapPoint[];
  tents: { at: MapPoint; color: string }[];
  camper?: { at: MapPoint };
  /** Fields of seeded random trees, placed in order. */
  randomTrees: {
    count: number;
    seed: number;
    span: number;
    clearance: number;
    /** Trees only grow where the ground is lower than this, units. */
    maxHeight: number;
    /** Share of the trees that are pines; the rest are oaks (default 0.6). */
    pineShare: number;
  }[];
  horizon: HorizonStyle;
  /** Street circuits only. */
  town: TownData | null;
  /** Desert Canyon Run's canyon, rocks, cacti and diner. */
  desert: DesertScenery | null;
  /** The Living Room's room, rug and furniture. */
  room: LivingRoomScenery | null;
  /** Theme Park's rides, stands and park. */
  fairground: FairgroundScenery | null;
}

export interface TrackData {
  id: string;
  name: string;
  theme: TrackTheme;
  map: { size: number; scale: number };
  /** Centerline as an SVG-style path, map units. Its order is the driving direction. */
  path: string;
  width: number;
  /** Lane offsets from the centerline along the normal, units. Lane 0 is the player's. */
  lanes: number[];
  /** Map point nearest the start/finish line. */
  start: MapPoint;
  laps: number;
  crossover: CrossoverData | null;
  /** Bumps in the road's height (none on most tracks). */
  crests: CrestData[];
  elevation: ElevationData;
  terrain: TerrainData | null;
  rules: TrackRules;
  curbs: boolean;
  barriers: BarrierData | null;
  sidewalks: SidewalkData | null;
  tunnel: TunnelData | null;
  scenery: SceneryData;
  /**
   * Rival difficulty. Easy and normal: share of the rival's safe speed it aims
   * for. Hard is the expert driver: share of its slip limit it dares to use.
   */
  aiSkill: { easy: number; normal: number; hard: number };
  /**
   * Cup rival skill range, share of the safe speed: a 1-star rival drives near
   * `low`, a 4-star one near `high` (see cup/field.ts). Kept apart from the
   * quick-race skills so retuning quick race leaves cups alone.
   */
  cupSkill: { low: number; high: number };
  /** Time-trial targets: the best lap that earns each medal, as a multiple of the class pace car's ideal lap (see classMedalTimes). */
  timeTrial: { bronze: number; silver: number; gold: number } | null;
}

type Json = Record<string, unknown>;

function fail(id: string, field: string, problem: string): never {
  throw new Error(`Track "${id}": ${field} ${problem}`);
}

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Checks the JSON's shape and returns it typed. Throws a message naming the bad field. */
export function parseTrackData(json: unknown): TrackData {
  if (!isObject(json)) throw new Error('Track file must be a JSON object');
  const id = typeof json.id === 'string' ? json.id : '?';
  const number = (value: unknown, field: string, min = -Infinity): number => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min) {
      fail(id, field, `must be a number${min > -Infinity ? ` of at least ${min}` : ''}`);
    }
    return value;
  };
  const string = (value: unknown, field: string): string => {
    if (typeof value !== 'string' || value === '') fail(id, field, 'must be a non-empty string');
    return value;
  };
  const point = (value: unknown, field: string): MapPoint => {
    if (!Array.isArray(value) || value.length !== 2) fail(id, field, 'must be [x, y]');
    return [number(value[0], `${field}[0]`), number(value[1], `${field}[1]`)];
  };
  const points = (value: unknown, field: string): MapPoint[] => {
    if (value === undefined) return [];
    if (!Array.isArray(value)) fail(id, field, 'must be a list of [x, y]');
    return value.map((p, i) => point(p, `${field}[${i}]`));
  };
  const object = (value: unknown, field: string): Json => {
    if (!isObject(value)) fail(id, field, 'must be an object');
    return value;
  };

  const color = (value: unknown, field: string): string => string(value, field);
  const parseTerrain = (t: Json): TerrainData => {
    const mountain = object(t.mountain, 'terrain.mountain');
    const ripple = object(t.ripple, 'terrain.ripple');
    const peaks = object(t.peaks, 'terrain.peaks');
    const peakList = peaks.list;
    if (!Array.isArray(peakList)) fail(id, 'terrain.peaks.list', 'must be a list');
    const shelf = object(t.shelf, 'terrain.shelf');
    const mesh = object(t.mesh, 'terrain.mesh');
    const inner = object(mesh.inner, 'terrain.mesh.inner');
    const outer = object(mesh.outer, 'terrain.mesh.outer');
    const c = object(t.colors, 'terrain.colors');
    const bands = c.bands;
    if (!Array.isArray(bands) || bands.length !== 4)
      fail(id, 'terrain.colors.bands', 'must list 4 heights');
    return {
      mountain: {
        center: point(mountain.center, 'terrain.mountain.center'),
        height: number(mountain.height, 'terrain.mountain.height'),
        spread: point(mountain.spread, 'terrain.mountain.spread'),
      },
      ripple: {
        amplitude: number(ripple.amplitude, 'terrain.ripple.amplitude'),
        frequency: point(ripple.frequency, 'terrain.ripple.frequency'),
      },
      peaks: peakList.map((p: unknown, i) => {
        const field = `terrain.peaks.list[${i}]`;
        if (!Array.isArray(p) || p.length !== 4) fail(id, field, 'must be [x, z, height, radius]');
        return [
          number(p[0], `${field}[0]`),
          number(p[1], `${field}[1]`),
          number(p[2], `${field}[2]`),
          number(p[3], `${field}[3]`, 0.001),
        ];
      }),
      shelf: {
        extraWidth: number(shelf.extraWidth, 'terrain.shelf.extraWidth', 0),
        drop: number(shelf.drop, 'terrain.shelf.drop'),
        blend: number(shelf.blend, 'terrain.shelf.blend', 0.001),
      },
      mesh: {
        inner: {
          size: number(inner.size, 'terrain.mesh.inner.size', 1),
          segments: number(inner.segments, 'terrain.mesh.inner.segments', 1),
        },
        outer: {
          size: number(outer.size, 'terrain.mesh.outer.size', 1),
          segments: number(outer.segments, 'terrain.mesh.outer.segments', 1),
          lower: number(outer.lower, 'terrain.mesh.outer.lower'),
        },
      },
      colors: {
        low: color(c.low, 'terrain.colors.low'),
        grass: color(c.grass, 'terrain.colors.grass'),
        scrub: color(c.scrub, 'terrain.colors.scrub'),
        rock: color(c.rock, 'terrain.colors.rock'),
        steep: color(c.steep, 'terrain.colors.steep'),
        snow: color(c.snow, 'terrain.colors.snow'),
        bands: [
          number(bands[0], 'terrain.colors.bands[0]'),
          number(bands[1], 'terrain.colors.bands[1]'),
          number(bands[2], 'terrain.colors.bands[2]'),
          number(bands[3], 'terrain.colors.bands[3]'),
        ],
        snowAbove: number(c.snowAbove, 'terrain.colors.snowAbove'),
        steepNormalY: number(c.steepNormalY, 'terrain.colors.steepNormalY'),
        outerGround: color(c.outerGround, 'terrain.colors.outerGround'),
      },
    };
  };

  string(json.id, 'id');
  const theme = json.theme;
  if (!THEMES.includes(theme as TrackTheme)) {
    fail(id, 'theme', `must be one of ${THEMES.join(', ')}`);
  }
  const map = object(json.map, 'map');
  const lanes = json.lanes;
  if (!Array.isArray(lanes) || lanes.length !== 2) fail(id, 'lanes', 'must list two lane offsets');

  let crossover: CrossoverData | null = null;
  if (json.crossover !== undefined && json.crossover !== null) {
    const c = object(json.crossover, 'crossover');
    const style = c.style;
    if (!BRIDGE_STYLES.includes(style as BridgeStyle)) {
      fail(id, 'crossover.style', `must be one of ${BRIDGE_STYLES.join(', ')}`);
    }
    if (style === 'painted' && c.color === undefined) {
      fail(id, 'crossover.color', 'is needed for the painted style');
    }
    crossover = {
      at: point(c.at, 'crossover.at'),
      upperHeading: point(c.upperHeading, 'crossover.upperHeading'),
      height: number(c.height, 'crossover.height', 0),
      ramp: number(c.ramp, 'crossover.ramp', 1),
      lowerRaise: c.lowerRaise === undefined ? 0 : number(c.lowerRaise, 'crossover.lowerRaise', 0),
      lowerRamp: c.lowerRamp === undefined ? 70 : number(c.lowerRamp, 'crossover.lowerRamp', 1),
      style: style as BridgeStyle,
      color: c.color === undefined ? null : string(c.color, 'crossover.color'),
    };
  }

  const s = object(json.scenery, 'scenery');
  const optionalObject = (value: unknown, field: string) =>
    value === undefined ? undefined : object(value, field);
  /** Medal lap times, each faster than the one before. */
  const medalTimes = (trial: Json) => {
    const times = {
      bronze: number(trial.bronze, 'timeTrial.bronze', 0),
      silver: number(trial.silver, 'timeTrial.silver', 0),
      gold: number(trial.gold, 'timeTrial.gold', 0),
    };
    if (!(times.gold < times.silver && times.silver < times.bronze)) {
      fail(id, 'timeTrial', 'needs gold < silver < bronze');
    }
    return times;
  };
  const lake = optionalObject(s.lake, 'scenery.lake');
  const pits = optionalObject(s.pits, 'scenery.pits');
  const list = (value: unknown, field: string): Json[] => {
    if (value === undefined) return [];
    if (!Array.isArray(value)) fail(id, field, 'must be a list');
    return value.map((item: unknown, i) => object(item, `${field}[${i}]`));
  };
  const lines = (value: unknown, field: string) =>
    list(value, field).map((line, i) => ({
      from: point(line.from, `${field}[${i}].from`),
      to: point(line.to, `${field}[${i}].to`),
      fence: line.fence !== false,
    }));
  const camper = optionalObject(s.camper, 'scenery.camper');
  // One field of random trees or a list of them (say a sparse wide one and a dense belt).
  const randomTrees = Array.isArray(s.randomTrees)
    ? list(s.randomTrees, 'scenery.randomTrees')
    : [optionalObject(s.randomTrees, 'scenery.randomTrees')].filter((f) => f !== undefined);
  const horizon = s.horizon;
  if (!HORIZONS.includes(horizon as HorizonStyle)) {
    fail(id, 'scenery.horizon', `must be one of ${HORIZONS.join(', ')}`);
  }
  const weatherStation = optionalObject(s.weatherStation, 'scenery.weatherStation');
  const rocks = optionalObject(s.rocks, 'scenery.rocks');
  const terrain = json.terrain === undefined ? null : parseTerrain(object(json.terrain, 'terrain'));
  const elevationJson = optionalObject(json.elevation, 'elevation');
  const elevationSource = elevationJson?.source ?? 'flat';
  if (elevationSource !== 'flat' && elevationSource !== 'terrain') {
    fail(id, 'elevation.source', 'must be "flat" or "terrain"');
  }
  if (elevationSource === 'terrain' && !terrain) {
    fail(id, 'elevation.source', 'is "terrain" but the track has no terrain');
  }
  const rules = object(json.rules, 'rules');
  const reader = createJsonReader(id);
  const tunnelStyle = (value: unknown): 'box' | 'rock' => {
    if (value === undefined || value === 'box') return 'box';
    if (value === 'rock') return 'rock';
    fail(id, 'tunnel.style', 'must be "box" or "rock"');
  };
  const tents = s.tents === undefined ? [] : s.tents;
  if (!Array.isArray(tents)) fail(id, 'scenery.tents', 'must be a list');
  const skill = object(json.aiSkill, 'aiSkill');
  const cupSkill = object(json.cupSkill, 'cupSkill');
  const trial = optionalObject(json.timeTrial, 'timeTrial');
  const width = number(json.width, 'width', 1);

  const rect = (value: unknown, field: string): MapRect => {
    if (!Array.isArray(value) || value.length !== 4)
      fail(id, field, 'must be [x, y, width, height]');
    return [
      number(value[0], `${field}[0]`),
      number(value[1], `${field}[1]`),
      number(value[2], `${field}[2]`, 0.001),
      number(value[3], `${field}[3]`, 0.001),
    ];
  };
  const colors = (value: unknown, field: string): string[] => {
    if (!Array.isArray(value) || value.length === 0) fail(id, field, 'must list colors');
    return value.map((c: unknown, i) => color(c, `${field}[${i}]`));
  };
  // `false` (or no field) means no barriers.
  const barriersJson =
    json.barriers === false ? undefined : optionalObject(json.barriers, 'barriers');
  const sidewalksJson = optionalObject(json.sidewalks, 'sidewalks');
  const tunnelJson = optionalObject(json.tunnel, 'tunnel');
  const landJson = optionalObject(s.land, 'scenery.land');
  const parseTown = (land: Json): TownData => {
    const water = object(s.water, 'scenery.water');
    const hotel = optionalObject(s.hotel, 'scenery.hotel');
    const pool = optionalObject(s.pool, 'scenery.pool');
    const furniture = optionalObject(s.streetFurniture, 'scenery.streetFurniture');
    const boats = optionalObject(s.boats, 'scenery.boats');
    const outskirts = optionalObject(s.outskirts, 'scenery.outskirts');
    const rooftopFans = s.rooftopFans === undefined ? [] : s.rooftopFans;
    if (!Array.isArray(rooftopFans)) fail(id, 'scenery.rooftopFans', 'must be a list');
    const buildings = list(s.buildings, 'scenery.buildings').map((b, i): BuildingData => {
      const field = `scenery.buildings[${i}]`;
      const roof = b.roof ?? 'flat';
      if (roof !== 'flat' && roof !== 'pitched')
        fail(id, `${field}.roof`, 'must be "flat" or "pitched"');
      return {
        rect: rect(b.rect, `${field}.rect`),
        color: color(b.color, `${field}.color`),
        floors: number(b.floors, `${field}.floors`, 1),
        roof,
      };
    });
    return {
      land: {
        polygon: points(land.polygon, 'scenery.land.polygon'),
        paving: color(land.paving, 'scenery.land.paving'),
        quay: color(land.quay, 'scenery.land.quay'),
      },
      water: {
        color: color(water.color, 'scenery.water.color'),
        level: number(water.level, 'scenery.water.level'),
      },
      buildings,
      floorHeight: number(s.floorHeight, 'scenery.floorHeight', 0.1),
      awningColors: colors(s.awningColors, 'scenery.awningColors'),
      hotel: hotel
        ? {
            rect: rect(hotel.rect, 'scenery.hotel.rect'),
            color: color(hotel.color, 'scenery.hotel.color'),
            floors: number(hotel.floors, 'scenery.hotel.floors', 1),
            sign: string(hotel.sign, 'scenery.hotel.sign'),
            signColor: color(hotel.signColor, 'scenery.hotel.signColor'),
          }
        : null,
      pool: pool ? { rect: rect(pool.rect, 'scenery.pool.rect') } : null,
      palms: points(s.palms, 'scenery.palms'),
      lamps: points(s.lamps, 'scenery.lamps'),
      yachts: list(s.yachts, 'scenery.yachts').map((y, i) => ({
        at: point(y.at, `scenery.yachts[${i}].at`),
        rotation:
          y.rotation === undefined ? 0 : number(y.rotation, `scenery.yachts[${i}].rotation`),
      })),
      cafes: points(s.cafes, 'scenery.cafes'),
      rooftopFans: rooftopFans.map((index: unknown, i) => {
        const value = number(index, `scenery.rooftopFans[${i}]`, 0);
        if (!Number.isInteger(value) || value >= buildings.length) {
          fail(id, `scenery.rooftopFans[${i}]`, 'must be a building index');
        }
        return value;
      }),
      streetFurniture: furniture
        ? {
            spacing: number(furniture.spacing, 'scenery.streetFurniture.spacing', 1),
            offset: number(furniture.offset, 'scenery.streetFurniture.offset', 0),
            treeShare: number(furniture.treeShare ?? 0, 'scenery.streetFurniture.treeShare', 0),
            seed: number(furniture.seed ?? 1, 'scenery.streetFurniture.seed'),
          }
        : null,
      boats: boats
        ? {
            count: number(boats.count, 'scenery.boats.count', 0),
            seed: number(boats.seed ?? 1, 'scenery.boats.seed'),
          }
        : null,
      outskirts: outskirts
        ? {
            reach: number(outskirts.reach, 'scenery.outskirts.reach', 0),
            block: number(outskirts.block, 'scenery.outskirts.block', 1),
            street: number(outskirts.street, 'scenery.outskirts.street', 0),
            floors: point(outskirts.floors, 'scenery.outskirts.floors'),
            colors: colors(outskirts.colors, 'scenery.outskirts.colors'),
            seed: number(outskirts.seed ?? 1, 'scenery.outskirts.seed'),
          }
        : null,
    };
  };

  return {
    id,
    name: string(json.name, 'name'),
    theme: theme as TrackTheme,
    map: { size: number(map.size, 'map.size', 1), scale: number(map.scale, 'map.scale', 0.001) },
    path: string(json.path, 'path'),
    width,
    lanes: lanes.map((offset, i) => number(offset, `lanes[${i}]`)),
    start: point(json.start, 'start'),
    laps: number(json.laps, 'laps', 1),
    crossover,
    crests: list(json.crests, 'crests').map((crest, i) => ({
      at: point(crest.at, `crests[${i}].at`),
      height: number(crest.height, `crests[${i}].height`, 0),
      length: number(crest.length, `crests[${i}].length`, 1),
      rock: crest.rock === true,
      sign: crest.sign === true,
    })),
    elevation: {
      source: elevationSource,
      presmooth:
        elevationJson?.presmooth === undefined
          ? 0
          : number(elevationJson.presmooth, 'elevation.presmooth', 0),
      maxGrade:
        elevationJson?.maxGrade === undefined
          ? null
          : number(elevationJson.maxGrade, 'elevation.maxGrade', 0),
    },
    terrain,
    rules: {
      minRadius: number(rules.minRadius, 'rules.minRadius', 0),
      maxGradePct: number(rules.maxGradePct, 'rules.maxGradePct', 0),
      minCrestLiftSpeed:
        rules.minCrestLiftSpeed === undefined
          ? DEFAULT_MIN_CREST_LIFT_SPEED
          : number(rules.minCrestLiftSpeed, 'rules.minCrestLiftSpeed', 0),
      laneLengthBalance:
        rules.laneLengthBalancePct === undefined
          ? null
          : number(rules.laneLengthBalancePct, 'rules.laneLengthBalancePct', 0) / 100,
    },
    curbs: json.curbs === true,
    barriers: barriersJson
      ? {
          offset:
            barriersJson.offset === undefined
              ? width / 2 + DEFAULT_BORDER_WIDTH
              : number(barriersJson.offset, 'barriers.offset', 0),
          height: number(barriersJson.height, 'barriers.height', 0.01),
          stripe: number(barriersJson.stripe, 'barriers.stripe', 0.01),
        }
      : null,
    sidewalks: sidewalksJson
      ? {
          from: number(sidewalksJson.from, 'sidewalks.from', 0),
          to: number(sidewalksJson.to, 'sidewalks.to', 0),
          color: color(sidewalksJson.color, 'sidewalks.color'),
        }
      : null,
    tunnel: tunnelJson
      ? {
          style: tunnelStyle(tunnelJson.style),
          from: point(tunnelJson.from, 'tunnel.from'),
          to: point(tunnelJson.to, 'tunnel.to'),
          halfWidth:
            tunnelJson.halfWidth === undefined
              ? width / 2 + DEFAULT_TUNNEL_SIDE_ROOM
              : number(tunnelJson.halfWidth, 'tunnel.halfWidth', 0),
          wallHeight: number(tunnelJson.wallHeight, 'tunnel.wallHeight', 0.1),
          roofThickness: number(tunnelJson.roofThickness, 'tunnel.roofThickness', 0.01),
          echo: tunnelJson.echo === true,
        }
      : null,
    scenery: {
      ground:
        s.ground === undefined
          ? (terrain?.colors.outerGround ?? '#8fcf6f')
          : string(s.ground, 'scenery.ground'),
      weatherStation: weatherStation && {
        at: point(weatherStation.at, 'scenery.weatherStation.at'),
      },
      rocks: rocks && {
        count: number(rocks.count, 'scenery.rocks.count', 0),
        seed: rocks.seed === undefined ? 23 : number(rocks.seed, 'scenery.rocks.seed'),
        span: number(rocks.span, 'scenery.rocks.span', 0),
        minHeight: number(rocks.minHeight, 'scenery.rocks.minHeight'),
        clearance: number(rocks.clearance, 'scenery.rocks.clearance', 0),
      },
      lake: lake && {
        center: point(lake.center, 'scenery.lake.center'),
        radii: point(lake.radii, 'scenery.lake.radii'),
      },
      grandstands: list(s.grandstands, 'scenery.grandstands').map((stand, i) => ({
        center: point(stand.center, `scenery.grandstands[${i}].center`),
        width: number(stand.width, `scenery.grandstands[${i}].width`, 1),
        turn: stand.turn === undefined ? 0 : number(stand.turn, `scenery.grandstands[${i}].turn`),
        roof:
          stand.roof === undefined ? null : number(stand.roof, `scenery.grandstands[${i}].roof`, 0),
      })),
      pits: pits && {
        center: point(pits.center, 'scenery.pits.center'),
        width: number(pits.width, 'scenery.pits.width', 1),
        turn: pits.turn === undefined ? 0 : number(pits.turn, 'scenery.pits.turn'),
      },
      crowds: lines(s.crowds, 'scenery.crowds'),
      flags: points(s.flags, 'scenery.flags'),
      parkedCars: list(s.parkedCars, 'scenery.parkedCars').map((row, i) => ({
        at: point(row.at, `scenery.parkedCars[${i}].at`),
        count: number(row.count, `scenery.parkedCars[${i}].count`, 1),
        turn: row.turn === undefined ? 0 : number(row.turn, `scenery.parkedCars[${i}].turn`),
      })),
      pines: points(s.pines, 'scenery.pines'),
      oaks: points(s.oaks, 'scenery.oaks'),
      hayBales: points(s.hayBales, 'scenery.hayBales'),
      tents: tents.map((t: unknown, i) => {
        const tent = object(t, `scenery.tents[${i}]`);
        return {
          at: point(tent.at, `scenery.tents[${i}].at`),
          color: string(tent.color, `scenery.tents[${i}].color`),
        };
      }),
      camper: camper && { at: point(camper.at, 'scenery.camper.at') },
      randomTrees: randomTrees.map((field, i) => {
        const name = `scenery.randomTrees[${i}]`;
        return {
          count: number(field.count, `${name}.count`, 0),
          seed: number(field.seed, `${name}.seed`),
          span: number(field.span, `${name}.span`, 0),
          clearance: number(field.clearance, `${name}.clearance`, 0),
          maxHeight:
            field.maxHeight === undefined ? Infinity : number(field.maxHeight, `${name}.maxHeight`),
          pineShare:
            field.pineShare === undefined
              ? DEFAULT_PINE_SHARE
              : number(field.pineShare, `${name}.pineShare`, 0),
        };
      }),
      horizon: horizon as HorizonStyle,
      town: landJson ? parseTown(landJson) : null,
      desert: theme === 'desert' ? parseDesertScenery(s, reader) : null,
      room: theme === 'living' ? parseLivingRoomScenery(s, reader) : null,
      fairground: theme === 'fairground' ? parseFairgroundScenery(s, reader) : null,
    },
    aiSkill: {
      easy: number(skill.easy, 'aiSkill.easy', 0),
      normal: number(skill.normal, 'aiSkill.normal', 0),
      hard: number(skill.hard, 'aiSkill.hard', 0),
    },
    cupSkill: {
      low: number(cupSkill.low, 'cupSkill.low', 0),
      high: number(cupSkill.high, 'cupSkill.high', 0),
    },
    timeTrial: trial ? medalTimes(trial) : null,
  };
}

/** Converts a map point to world (x, z). */
export function mapToWorld(data: TrackData, [x, y]: MapPoint): { x: number; z: number } {
  const half = data.map.size / 2;
  return { x: (x - half) * data.map.scale, z: (y - half) * data.map.scale };
}
