// Car parts: the catalog in data/parts.json, and how a build (the part fitted
// in each slot) changes a car's stats. Every part trades stat points, and a
// build may add at most `buildPointLimit` points in total, so a tuned car
// keeps its place in the roster. A built car is an ordinary CarDefinition with
// new stats and physics, so the sim, ghosts and AI need nothing else.

import partsJson from '../../data/parts.json';
import { carPhysics, type Build, type CarDefinition, type CarStats } from './carStats';
import { STAT_MAX, STAT_MIN } from './tuning';

/** The slots, in garage order. Each has its own icon in the UI. */
export const SLOT_IDS = ['engine', 'gearbox', 'tires', 'suspension', 'weight', 'aero'] as const;
export type SlotId = (typeof SLOT_IDS)[number];

export interface Part {
  /** Unique across every slot. */
  id: string;
  name: string;
  /** One line for the garage. */
  blurb: string;
  /** Stat points the part adds (negative: takes away). */
  effect: CarStats;
  /** Coins. */
  price: number;
}

export interface PartSlot {
  id: SlotId;
  name: string;
  /** The upgrades; the stock part is implied and changes nothing. */
  parts: readonly Part[];
}

export interface PartsCatalog {
  /** Most stat points a whole build may add, after its trade-offs. */
  buildPointLimit: number;
  slots: readonly PartSlot[];
}

export type { Build } from './carStats';

const STAT_KEYS = ['speed', 'acceleration', 'handling'] as const;
const NO_EFFECT: CarStats = { speed: 0, acceleration: 0, handling: 0 };

/** Checks data/parts.json (or test data). Throws with the problem. */
export function parsePartsCatalog(json: unknown): PartsCatalog {
  const fail = (message: string): never => {
    throw new Error(`Parts: ${message}`);
  };
  const raw = json as { buildPointLimit?: unknown; slots?: unknown } | null;
  const limit = raw?.buildPointLimit;
  if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 0) {
    fail('buildPointLimit must be a whole number, 0 or more');
  }
  if (!Array.isArray(raw?.slots)) fail('slots must be a list');
  const slots = raw?.slots as unknown[];
  const slotIds = slots.map((slot) => (slot as { id?: unknown }).id);
  if (slotIds.join() !== SLOT_IDS.join()) fail(`slots must be ${SLOT_IDS.join(', ')} in order`);
  const partIds = new Set<string>();
  for (const slot of slots as PartSlot[]) {
    if (typeof slot.name !== 'string' || slot.name === '') fail(`slot ${slot.id} needs a name`);
    if (!Array.isArray(slot.parts) || slot.parts.length === 0) {
      fail(`slot ${slot.id} needs at least one part`);
    }
    for (const part of slot.parts) {
      const where = `part ${String(part.id)} in ${slot.id}`;
      if (typeof part.id !== 'string' || part.id === '') fail(`a part in ${slot.id} has no id`);
      if (partIds.has(part.id)) fail(`${where}: the id is used twice`);
      partIds.add(part.id);
      if (typeof part.name !== 'string' || part.name === '') fail(`${where} needs a name`);
      if (typeof part.blurb !== 'string') fail(`${where} needs a blurb`);
      if (typeof part.price !== 'number' || !Number.isInteger(part.price) || part.price < 0) {
        fail(`${where}: price must be a whole number of coins`);
      }
      for (const key of STAT_KEYS) {
        const value = part.effect?.[key];
        if (typeof value !== 'number' || !Number.isInteger(value)) {
          fail(`${where}: effect.${key} must be a whole number`);
        }
      }
    }
  }
  return raw as PartsCatalog;
}

export const PARTS: PartsCatalog = parsePartsCatalog(partsJson);

export function findSlot(slotId: string, catalog = PARTS): PartSlot | null {
  return catalog.slots.find((slot) => slot.id === slotId) ?? null;
}

/** The part with this id in this slot, or null (stock or unknown). */
export function findPart(slotId: string, partId: string, catalog = PARTS): Part | null {
  return findSlot(slotId, catalog)?.parts.find((part) => part.id === partId) ?? null;
}

/** The build without unknown slots or parts. */
export function cleanBuild(build: Build, catalog = PARTS): Build {
  const clean: Record<string, string> = {};
  for (const [slotId, partId] of Object.entries(build)) {
    if (findPart(slotId, partId, catalog)) clean[slotId] = partId;
  }
  return clean;
}

/** The build with one slot changed; null puts the stock part back. */
export function withPart(build: Build, slotId: SlotId, partId: string | null): Build {
  const next = Object.entries(build).filter(([slot]) => slot !== slotId);
  if (partId !== null) next.push([slotId, partId]);
  return Object.fromEntries(next);
}

/** Stat points the whole build adds, per stat. */
export function buildEffect(build: Build, catalog = PARTS): CarStats {
  const total = { ...NO_EFFECT };
  for (const [slotId, partId] of Object.entries(build)) {
    const part = findPart(slotId, partId, catalog);
    if (!part) continue;
    for (const key of STAT_KEYS) total[key] += part.effect[key];
  }
  return total;
}

/** Net stat points the build adds: gains minus losses, before any stat hits its limit. */
export function buildPoints(build: Build, catalog = PARTS): number {
  const effect = buildEffect(build, catalog);
  return effect.speed + effect.acceleration + effect.handling;
}

export function isBuildAllowed(build: Build, catalog = PARTS): boolean {
  return buildPoints(build, catalog) <= catalog.buildPointLimit;
}

/** The car's stats with the build fitted, each kept within 1 to 10. */
export function buildStats(base: CarStats, build: Build, catalog = PARTS): CarStats {
  const effect = buildEffect(build, catalog);
  const clamp = (value: number) => Math.min(STAT_MAX, Math.max(STAT_MIN, value));
  return {
    speed: clamp(base.speed + effect.speed),
    acceleration: clamp(base.acceleration + effect.acceleration),
    handling: clamp(base.handling + effect.handling),
  };
}

/**
 * The car as it drives with the build fitted. `car` must be the stock car
 * from the roster; an empty build gives it back unchanged.
 */
export function carWithBuild(car: CarDefinition, build: Build, catalog = PARTS): CarDefinition {
  if (car.build) throw new Error(`Car "${car.id}" already has parts fitted`);
  const clean = cleanBuild(build, catalog);
  if (Object.keys(clean).length === 0) return car;
  const stats = buildStats(car.stats, clean, catalog);
  return { ...car, stats, physics: carPhysics(stats), build: clean };
}

export function sameBuild(a: Build, b: Build): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) if (a[key] !== b[key]) return false;
  return true;
}
