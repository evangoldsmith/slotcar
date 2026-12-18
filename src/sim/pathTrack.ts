// Geometry of a JSON track: the path is parsed, resampled evenly and smoothed
// in map units, converted to world units, given a base height (flat, or the
// terrain's natural height, smoothed and grade-limited), and then the
// crossover is found and raised into a bridge. Finally the loop is turned so
// that sample 0 sits on the start/finish line. Same steps and values as the track viewer's
// buildGeometry (reference/track-viewer.html).

import { limitGrade } from './elevation';
import { loopNormals } from './lane';
import { smoothLoop } from './math';
import { parsePath, resampleClosed, smoothClosed } from './path';
import type { TrackCrossing, TrackGeometry } from './track';
import { naturalHeight } from './terrain';
import { mapToWorld, type TrackData } from './trackData';
import type { Vec2 } from './vec';

/** Resampling step along the path, map units. */
const RESAMPLE_STEP = 1.2;
/** Smoothing of the resampled points: passes of a ±radius moving average. */
const SMOOTH_PASSES = 2;
const SMOOTH_RADIUS = 2;
/** Samples within this distance of the crossover point can be one of its passes, units. */
const CROSSING_SEARCH_RADIUS = 3;
/** A pass is a sample closer to the crossover point than its neighbors this many samples either way. */
const CROSSING_WINDOW = 40;
/** The upper pass's direction must match crossover.upperHeading at least this well (cosine). */
const UPPER_HEADING_MATCH = 0.7;
/** Smoothing of the road height, ± samples. */
const ELEVATION_SMOOTHING = 6;
/** The start line can't sit where the bridge has raised the road more than this, units. */
export const START_MAX_BUMP = 0.1;

function smoothstep(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return x * x * (3 - 2 * x);
}

/** Distance between two samples along the loop, the shorter way round, units. */
function loopDistance(cumulative: Float64Array, a: number, b: number): number {
  const length = cumulative[cumulative.length - 1];
  const d = Math.abs(cumulative[a] - cumulative[b]);
  return Math.min(d, length - d);
}

/** The world centerline of a track, before the start rotation. */
export function worldCenterline(data: TrackData): Vec2[] {
  const map = smoothClosed(
    resampleClosed(parsePath(data.path), RESAMPLE_STEP),
    SMOOTH_PASSES,
    SMOOTH_RADIUS,
  );
  return map.map((p) => mapToWorld(data, p));
}

/** Unit tangent at each sample, from its neighbors. */
function tangents(points: readonly Vec2[]): Vec2[] {
  const n = points.length;
  return points.map((_, i) => {
    const a = points[(i - 1 + n) % n];
    const b = points[(i + 1) % n];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
  });
}

function cumulativeLengths(points: readonly Vec2[]): Float64Array {
  const n = points.length;
  const cumulative = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    cumulative[i + 1] = cumulative[i] + Math.hypot(b.x - a.x, b.z - a.z);
  }
  return cumulative;
}

/**
 * Samples where the loop passes the crossover point: closest to it within
 * CROSSING_SEARCH_RADIUS, and closer than every sample ±CROSSING_WINDOW away.
 */
export function crossingPasses(points: readonly Vec2[], at: Vec2): number[] {
  const n = points.length;
  const distance = points.map((p) => Math.hypot(p.x - at.x, p.z - at.z));
  const passes: number[] = [];
  for (let i = 0; i < n; i++) {
    if (distance[i] > CROSSING_SEARCH_RADIUS) continue;
    let isMinimum = true;
    for (let d = -CROSSING_WINDOW; d <= CROSSING_WINDOW && isMinimum; d++) {
      if (distance[(i + d + n) % n] < distance[i]) isMinimum = false;
    }
    if (isMinimum) passes.push(i);
  }
  return passes;
}

function findCrossing(data: TrackData, points: readonly Vec2[]): TrackCrossing | null {
  const crossover = data.crossover;
  if (!crossover) return null;
  const passes = crossingPasses(points, mapToWorld(data, crossover.at));
  if (passes.length !== 2) {
    throw new Error(
      `Track "${data.id}": crossover.at should have exactly two passes nearby, found ${passes.length}`,
    );
  }
  const [hx, hy] = crossover.upperHeading;
  const headingLength = Math.hypot(hx, hy);
  const tangent = tangents(points);
  const matches = passes.filter(
    (i) => (tangent[i].x * hx + tangent[i].z * hy) / headingLength > UPPER_HEADING_MATCH,
  );
  if (matches.length !== 1) {
    throw new Error(
      `Track "${data.id}": exactly one pass should match crossover.upperHeading, ${matches.length} do`,
    );
  }
  const upper = matches[0];
  return { upper, lower: passes.find((i) => i !== upper) ?? upper };
}

/** Index of the sample nearest `start` where the road isn't raised. */
function startIndex(points: readonly Vec2[], bump: Float64Array, start: Vec2): number {
  let best = 0;
  let bestDistance = Infinity;
  points.forEach((p, i) => {
    const d = Math.hypot(p.x - start.x, p.z - start.z);
    if (d < bestDistance && bump[i] < START_MAX_BUMP) {
      bestDistance = d;
      best = i;
    }
  });
  return best;
}

/** Index of the sample nearest a world point. */
export function nearestSample(points: readonly Vec2[], at: Vec2): number {
  let best = 0;
  let bestDistance = Infinity;
  points.forEach((p, i) => {
    const d = Math.hypot(p.x - at.x, p.z - at.z);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  });
  return best;
}

/**
 * The samples a rock tunnel covers: from the one nearest its `from` end
 * forward to the one nearest its `to` end, following the road round any bend.
 */
export function roadTunnelRange(
  data: TrackData,
  points: readonly Vec2[],
): { from: number; to: number } | null {
  const tunnel = data.tunnel;
  if (!tunnel || tunnel.style !== 'rock') return null;
  return {
    from: nearestSample(points, mapToWorld(data, tunnel.from)),
    to: nearestSample(points, mapToWorld(data, tunnel.to)),
  };
}

/** True if sample `i` lies in the range from `from` forward to `to` around the loop. */
export function inSampleRange(i: number, range: { from: number; to: number }): boolean {
  return range.from <= range.to
    ? i >= range.from && i <= range.to
    : i >= range.from || i <= range.to;
}

/**
 * Which samples run through the tunnel. A box tunnel: those whose projection
 * onto the line between the tunnel's ends falls between them, within its
 * walls and under its roof (so the overpass above is outside). A rock
 * tunnel: the stretch of road between its two ends.
 */
export function tunnelSamples(
  data: TrackData,
  points: readonly Vec2[],
  elevation: ArrayLike<number>,
): boolean[] {
  const tunnel = data.tunnel;
  if (!tunnel) return points.map(() => false);
  const range = roadTunnelRange(data, points);
  if (range) return points.map((_, i) => inSampleRange(i, range));
  return points.map(
    (p, i) => withinTunnel(data, p, tunnel.halfWidth) && elevation[i] < tunnel.wallHeight,
  );
}

/** True if a world point lies between the tunnel's ends and within `reach` of its axis. */
export function withinTunnel(data: TrackData, p: Vec2, reach: number): boolean {
  const tunnel = data.tunnel;
  if (!tunnel) return false;
  const from = mapToWorld(data, tunnel.from);
  const to = mapToWorld(data, tunnel.to);
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  const along = ((p.x - from.x) * dx + (p.z - from.z) * dz) / length;
  const across = Math.abs((p.x - from.x) * dz - (p.z - from.z) * dx) / length;
  return along >= 0 && along <= length && across <= reach;
}

function rotate<T>(values: readonly T[], by: number): T[] {
  return values.map((_, i) => values[(i + by) % values.length]);
}

function rotateFloats(values: Float64Array, by: number): Float64Array {
  return Float64Array.from(values, (_, i) => values[(i + by) % values.length]);
}

export function buildPathTrackGeometry(data: TrackData): TrackGeometry {
  const points = worldCenterline(data);
  const n = points.length;
  const cumulative = cumulativeLengths(points);
  const crossing = findCrossing(data, points);

  // The road's base height before the bridge: flat, or the hillside under it.
  let ground: Float64Array = new Float64Array(n);
  if (data.elevation.source === 'terrain') {
    const natural = naturalHeight(data);
    ground = smoothLoop(
      points.map((p) => natural(p.x, p.z)),
      data.elevation.presmooth,
    );
  }
  if (data.elevation.maxGrade !== null) {
    const segments = Float64Array.from({ length: n }, (_, i) => cumulative[i + 1] - cumulative[i]);
    ground = limitGrade(ground, segments, data.elevation.maxGrade);
  }

  const bump = new Float64Array(n);
  const raise = new Float64Array(n);
  if (crossing && data.crossover) {
    const { height, ramp, lowerRaise, lowerRamp } = data.crossover;
    for (let i = 0; i < n; i++) {
      const fromUpper = loopDistance(cumulative, i, crossing.upper);
      bump[i] = height * smoothstep(1 - fromUpper / (ramp * data.map.scale));
      if (lowerRaise > 0) {
        const fromLower = loopDistance(cumulative, i, crossing.lower);
        raise[i] = lowerRaise * smoothstep(1 - fromLower / (lowerRamp * data.map.scale));
      }
    }
  }
  const crest = new Float64Array(n);
  for (const c of data.crests) {
    const top = nearestSample(points, mapToWorld(data, c.at));
    for (let i = 0; i < n; i++) {
      const along = loopDistance(cumulative, i, top);
      crest[i] += c.height * smoothstep(1 - along / (c.length * data.map.scale));
    }
  }
  const elevation = smoothLoop(
    bump.map((b, i) => ground[i] + b + raise[i] + crest[i]),
    ELEVATION_SMOOTHING,
  );

  // The start line keeps off the bridge and off any crest.
  const start = startIndex(
    points,
    bump.map((b, i) => b + crest[i]),
    mapToWorld(data, data.start),
  );
  const centerline = rotate(points, start);
  const rotated = (i: number) => (i - start + n) % n;
  const startElevation = rotateFloats(elevation, start);
  return {
    centerline,
    normals: loopNormals(centerline),
    elevation: startElevation,
    inTunnel: tunnelSamples(data, centerline, startElevation),
    bump: rotateFloats(bump, start),
    crossing: crossing && { upper: rotated(crossing.upper), lower: rotated(crossing.lower) },
  };
}
