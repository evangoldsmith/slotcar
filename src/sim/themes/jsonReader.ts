// Small typed readers for a track file's fields, shared by the theme
// scenery parsers. Each throws `Track "<id>": <field> <problem>` on a bad
// value, like the main loader in trackData.ts.

import type { MapPoint } from '../path';

export type Json = Record<string, unknown>;
/** A map-units rectangle: [x, y, width, height]. */
export type Rect = [number, number, number, number];

export interface JsonReader {
  fail(field: string, problem: string): never;
  number(value: unknown, field: string, min?: number): number;
  /** A number, or `fallback` when the field is missing. */
  numberOr(value: unknown, field: string, fallback: number, min?: number): number;
  string(value: unknown, field: string): string;
  point(value: unknown, field: string): MapPoint;
  points(value: unknown, field: string): MapPoint[];
  rect(value: unknown, field: string): Rect;
  rects(value: unknown, field: string): Rect[];
  object(value: unknown, field: string): Json;
  list(value: unknown, field: string): Json[];
  colors(value: unknown, field: string, count?: number): string[];
}

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createJsonReader(id: string): JsonReader {
  const fail = (field: string, problem: string): never => {
    throw new Error(`Track "${id}": ${field} ${problem}`);
  };
  const number = (value: unknown, field: string, min = -Infinity): number => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min) {
      fail(field, `must be a number${min > -Infinity ? ` of at least ${min}` : ''}`);
    }
    return value as number;
  };
  const string = (value: unknown, field: string): string => {
    if (typeof value !== 'string' || value === '') fail(field, 'must be a non-empty string');
    return value as string;
  };
  const point = (value: unknown, field: string): MapPoint => {
    if (!Array.isArray(value) || value.length !== 2) fail(field, 'must be [x, y]');
    const pair = value as unknown[];
    return [number(pair[0], `${field}[0]`), number(pair[1], `${field}[1]`)];
  };
  const rect = (value: unknown, field: string): Rect => {
    if (!Array.isArray(value) || value.length !== 4) fail(field, 'must be [x, y, width, height]');
    const v = value as unknown[];
    return [
      number(v[0], `${field}[0]`),
      number(v[1], `${field}[1]`),
      number(v[2], `${field}[2]`, 0.001),
      number(v[3], `${field}[3]`, 0.001),
    ];
  };
  const array = (value: unknown, field: string): unknown[] => {
    if (value === undefined) return [];
    if (!Array.isArray(value)) fail(field, 'must be a list');
    return value as unknown[];
  };
  const object = (value: unknown, field: string): Json => {
    if (!isObject(value)) fail(field, 'must be an object');
    return value as Json;
  };
  return {
    fail,
    number,
    numberOr: (value, field, fallback, min) =>
      value === undefined ? fallback : number(value, field, min),
    string,
    point,
    points: (value, field) => array(value, field).map((p, i) => point(p, `${field}[${i}]`)),
    rect,
    rects: (value, field) => array(value, field).map((r, i) => rect(r, `${field}[${i}]`)),
    object,
    list: (value, field) => array(value, field).map((item, i) => object(item, `${field}[${i}]`)),
    colors: (value, field, count) => {
      const list = array(value, field);
      if (list.length === 0 || (count !== undefined && list.length !== count)) {
        fail(field, count === undefined ? 'must list colors' : `must list ${count} colors`);
      }
      return list.map((c, i) => string(c, `${field}[${i}]`));
    },
  };
}
