// The track JSON format (data/tracks/*.json) and its loader. A track is drawn
// on a 720 x 720 map in map units and converted to world units with
// world = (map - size / 2) * scale. See docs/handoff-pinewood.md.

import type { MapPoint } from './path';

export type TrackTheme = 'park' | 'woods';
export type BridgeStyle = 'wood' | 'stone' | 'concrete';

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
  style: BridgeStyle;
}

export interface SceneryData {
  ground: string;
  lake?: { center: MapPoint; radii: MapPoint };
  /** Seated stands. `turn` is degrees, counterclockwise seen from above; at 0 the fans face map up. */
  grandstands: { center: MapPoint; width: number; turn: number }[];
  /** The pit garage and lane, anchored at the garage front; `turn` as for grandstands. */
  pits?: { center: MapPoint; width: number; turn: number };
  /** Standing fans behind a fence from one map point to another. */
  crowds: { from: MapPoint; to: MapPoint }[];
  /** Rows of stacked tyres from one map point to another. */
  tireWalls: { from: MapPoint; to: MapPoint }[];
  flags: MapPoint[];
  marshalPosts: MapPoint[];
  /** A row of parked cars starting at `at`, `turn` degrees as above. */
  parkedCars: { at: MapPoint; count: number; turn: number }[];
  pines: MapPoint[];
  oaks: MapPoint[];
  hayBales: MapPoint[];
  tents: { at: MapPoint; color: string }[];
  camper?: { at: MapPoint };
  randomTrees?: { count: number; seed: number; span: number; clearance: number };
  horizon: 'woods';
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
  curbs: boolean;
  barriers: boolean;
  scenery: SceneryData;
  aiSkill: { easy: number; normal: number; hard: number };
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

  string(json.id, 'id');
  const theme = json.theme;
  if (theme !== 'park' && theme !== 'woods') fail(id, 'theme', 'must be "park" or "woods"');
  const map = object(json.map, 'map');
  const lanes = json.lanes;
  if (!Array.isArray(lanes) || lanes.length !== 2) fail(id, 'lanes', 'must list two lane offsets');

  let crossover: CrossoverData | null = null;
  if (json.crossover !== undefined && json.crossover !== null) {
    const c = object(json.crossover, 'crossover');
    const style = c.style;
    if (style !== 'wood' && style !== 'stone' && style !== 'concrete') {
      fail(id, 'crossover.style', 'must be "wood", "stone" or "concrete"');
    }
    crossover = {
      at: point(c.at, 'crossover.at'),
      upperHeading: point(c.upperHeading, 'crossover.upperHeading'),
      height: number(c.height, 'crossover.height', 0),
      ramp: number(c.ramp, 'crossover.ramp', 1),
      lowerRaise: c.lowerRaise === undefined ? 0 : number(c.lowerRaise, 'crossover.lowerRaise', 0),
      style,
    };
  }

  const s = object(json.scenery, 'scenery');
  const optionalObject = (value: unknown, field: string) =>
    value === undefined ? undefined : object(value, field);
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
    }));
  const camper = optionalObject(s.camper, 'scenery.camper');
  const randomTrees = optionalObject(s.randomTrees, 'scenery.randomTrees');
  if (s.horizon !== 'woods') fail(id, 'scenery.horizon', 'must be "woods"');
  const tents = s.tents === undefined ? [] : s.tents;
  if (!Array.isArray(tents)) fail(id, 'scenery.tents', 'must be a list');
  const skill = object(json.aiSkill, 'aiSkill');

  return {
    id,
    name: string(json.name, 'name'),
    theme,
    map: { size: number(map.size, 'map.size', 1), scale: number(map.scale, 'map.scale', 0.001) },
    path: string(json.path, 'path'),
    width: number(json.width, 'width', 1),
    lanes: lanes.map((offset, i) => number(offset, `lanes[${i}]`)),
    start: point(json.start, 'start'),
    laps: number(json.laps, 'laps', 1),
    crossover,
    curbs: json.curbs === true,
    barriers: json.barriers === true,
    scenery: {
      ground: string(s.ground, 'scenery.ground'),
      lake: lake && {
        center: point(lake.center, 'scenery.lake.center'),
        radii: point(lake.radii, 'scenery.lake.radii'),
      },
      grandstands: list(s.grandstands, 'scenery.grandstands').map((stand, i) => ({
        center: point(stand.center, `scenery.grandstands[${i}].center`),
        width: number(stand.width, `scenery.grandstands[${i}].width`, 1),
        turn: stand.turn === undefined ? 0 : number(stand.turn, `scenery.grandstands[${i}].turn`),
      })),
      pits: pits && {
        center: point(pits.center, 'scenery.pits.center'),
        width: number(pits.width, 'scenery.pits.width', 1),
        turn: pits.turn === undefined ? 0 : number(pits.turn, 'scenery.pits.turn'),
      },
      crowds: lines(s.crowds, 'scenery.crowds'),
      tireWalls: lines(s.tireWalls, 'scenery.tireWalls'),
      flags: points(s.flags, 'scenery.flags'),
      marshalPosts: points(s.marshalPosts, 'scenery.marshalPosts'),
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
      randomTrees: randomTrees && {
        count: number(randomTrees.count, 'scenery.randomTrees.count', 0),
        seed: number(randomTrees.seed, 'scenery.randomTrees.seed'),
        span: number(randomTrees.span, 'scenery.randomTrees.span', 0),
        clearance: number(randomTrees.clearance, 'scenery.randomTrees.clearance', 0),
      },
      horizon: 'woods',
    },
    aiSkill: {
      easy: number(skill.easy, 'aiSkill.easy', 0),
      normal: number(skill.normal, 'aiSkill.normal', 0),
      hard: number(skill.hard, 'aiSkill.hard', 0),
    },
  };
}

/** Converts a map point to world (x, z). */
export function mapToWorld(data: TrackData, [x, y]: MapPoint): { x: number; z: number } {
  const half = data.map.size / 2;
  return { x: (x - half) * data.map.scale, z: (y - half) * data.map.scale };
}
