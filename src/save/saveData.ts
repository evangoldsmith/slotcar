// What the game remembers between visits: coins, the cars owned, the tracks
// open, time-trial medals and best laps per track, each car's paint and
// parts, the class-stage wins, the best race lap per track and the best
// finish in each cup at each class. A plain JSON object with a `version`, so older saves can be upgraded (see
// migrations.ts). Reading is forgiving: a bad field falls back to its default
// instead of losing the whole save.

import type { Build, CarPaint } from '../sim/carStats';
import { FIELD_SIZE } from '../sim/cup/cups';
import { MEDALS, type Medal } from '../progress/progression';

export const SAVE_VERSION = 8;

export interface TrialBest {
  carId: string;
  /** Best lap, seconds. */
  lapTime: number;
  /** The parts fitted for the lap (kept for later; not shown yet). */
  build: Build;
}

/** One car's parts: every part bought for it, and the one fitted in each slot. */
export interface CarParts {
  /** Part ids. */
  owned: string[];
  fitted: Record<string, string>;
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  coins: number;
  /** Cars the player can race, the starter included. */
  ownedCars: string[];
  /** Tracks opened by race wins (tracks open from the start are not listed). */
  openedTracks: string[];
  /** Best time-trial medal per track id. */
  medals: Record<string, Medal>;
  /** Best time-trial lap per track id. */
  trialBests: Record<string, TrialBest>;
  /** Chosen paint per car id. */
  paints: Record<string, CarPaint>;
  /** Parts per car id. */
  parts: Record<string, CarParts>;
  /** Per class id, the stage tracks won in a car of that class. */
  classWins: Record<string, string[]>;
  /** Best lap in a one-player race per track id, seconds. */
  raceBests: Record<string, number>;
  /** Best finishing place (1 to 4) per cup level, keyed "cupId/classId". */
  cups: Record<string, number>;
}

/** A fresh save: the starter car and the starting coins. */
export function newSave(starterCarId: string, startingCoins: number): SaveData {
  return {
    version: SAVE_VERSION,
    coins: startingCoins,
    ownedCars: [starterCarId],
    openedTracks: [],
    medals: {},
    trialBests: {},
    paints: {},
    parts: {},
    classWins: {},
    raceBests: {},
    cups: {},
  };
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

/** Keeps the entries of a record whose values pass `read`. */
function record<T>(value: unknown, read: (entry: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObject(value)) return out;
  for (const [key, entry] of Object.entries(value)) {
    const parsed = read(entry);
    if (parsed !== null) out[key] = parsed;
  }
  return out;
}

function paint(value: unknown): CarPaint | null {
  if (!isObject(value)) return null;
  const { body, accent, number } = value;
  if (typeof body !== 'string' || !HEX_COLOR.test(body)) return null;
  if (typeof accent !== 'string' || !HEX_COLOR.test(accent)) return null;
  if (typeof number !== 'number' || !Number.isInteger(number) || number < 1 || number > 99) {
    return null;
  }
  return { body, accent, number };
}

/** A slot-to-part record, keeping only text entries. */
function build(value: unknown): Record<string, string> {
  return record(value, (part) => (typeof part === 'string' ? part : null));
}

function trialBest(value: unknown): TrialBest | null {
  if (!isObject(value)) return null;
  const { carId, lapTime } = value;
  if (typeof carId !== 'string' || typeof lapTime !== 'number' || !(lapTime > 0)) return null;
  return { carId, lapTime, build: build(value.build) };
}

function carParts(value: unknown): CarParts | null {
  if (!isObject(value)) return null;
  return { owned: [...new Set(strings(value.owned))], fitted: build(value.fitted) };
}

/**
 * Reads a save of the current version, field by field. The starter car is
 * always owned, whatever the save says.
 */
export function readSave(json: Json, starterCarId: string, startingCoins: number): SaveData {
  const fresh = newSave(starterCarId, startingCoins);
  const coins =
    typeof json.coins === 'number' && Number.isFinite(json.coins) && json.coins >= 0
      ? Math.floor(json.coins)
      : fresh.coins;
  return {
    version: SAVE_VERSION,
    coins,
    ownedCars: [...new Set([starterCarId, ...strings(json.ownedCars)])],
    openedTracks: [...new Set(strings(json.openedTracks))],
    medals: record(json.medals, (m) => MEDALS.find((medal) => medal === m) ?? null),
    trialBests: record(json.trialBests, trialBest),
    paints: record(json.paints, paint),
    parts: record(json.parts, carParts),
    classWins: record(json.classWins, (tracks) => [...new Set(strings(tracks))]),
    raceBests: record(json.raceBests, (lap) =>
      typeof lap === 'number' && Number.isFinite(lap) && lap > 0 ? lap : null,
    ),
    cups: record(json.cups, (place) =>
      typeof place === 'number' && Number.isInteger(place) && place >= 1 && place <= FIELD_SIZE
        ? place
        : null,
    ),
  };
}
