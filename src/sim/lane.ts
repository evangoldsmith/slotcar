// Lane geometry. A lane is the path of one slot: the centerline shifted
// sideways by a fixed offset. For each sample it stores the distance along
// the lane, the heading and the (smoothed) curvature that the physics reads,
// the road's height, its slope and its vertical curvature (crests and dips).
// Distances and curvature are measured flat (x and z).

import {
  CURVATURE_SMOOTHING_SAMPLES,
  MIN_CORNER_RADIUS,
  PITCH_HALF_SPAN,
  VERTICAL_CURVATURE_SMOOTHING_SAMPLES,
} from './tuning';
import { clamp, smoothLoop, wrapAngle, wrapDistance } from './math';
import { headingBetween, type Vec2 } from './vec';

export interface Lane {
  /** Sample points of the lane, a closed loop. */
  readonly points: readonly Vec2[];
  /** Number of samples. */
  readonly count: number;
  /** Length from sample i to sample i + 1 (wrapping), units. */
  readonly segmentLength: Float64Array;
  /** Distance along the lane at sample i, units. Has count + 1 entries; the last is the lap length. */
  readonly cumulative: Float64Array;
  /** Heading at sample i, from its neighbors, radians (0 = +z, see vec.ts). */
  readonly heading: Float64Array;
  /** Curvature at sample i before smoothing, 1/units. Positive where the heading increases. */
  readonly rawCurvature: Float64Array;
  /** Smoothed curvature at sample i, and capped at 1/MIN_CORNER_RADIUS if the lane was built with the cap, 1/units. */
  readonly curvature: Float64Array;
  /** Height of the road surface at sample i, units (0 is the ground). */
  readonly elevation: Float64Array;
  /** Rise over run along the lane at sample i: positive uphill. */
  readonly slope: Float64Array;
  /** Smoothed second derivative of height over distance at sample i, 1/units. Negative on crests. */
  readonly verticalCurvature: Float64Array;
  /** Lap length, units. */
  readonly length: number;
}

/** The lane at one distance, interpolated between samples. */
export interface LaneSample {
  /** Index of the sample at or before this distance. */
  index: number;
  x: number;
  z: number;
  /** Radians. */
  heading: number;
  /** 1/units, signed. */
  curvature: number;
  /** Road height, units. */
  elevation: number;
  /** Rise over run, positive uphill. */
  slope: number;
  /** 1/units, negative on crests. */
  verticalCurvature: number;
}

/**
 * Unit normals of a closed loop of points: the direction of travel turned a
 * quarter turn, (tangent.z, -tangent.x). A positive lane offset moves along it.
 */
export function loopNormals(points: readonly Vec2[]): Vec2[] {
  const n = points.length;
  return points.map((_, i) => {
    const before = points[(i - 1 + n) % n];
    const after = points[(i + 1) % n];
    const dx = after.x - before.x;
    const dz = after.z - before.z;
    // Same arithmetic as three.js Vector3.normalize(), so the geometry matches the demo.
    const inverseLength = 1 / Math.sqrt(dx * dx + dz * dz);
    return { x: dz * inverseLength, z: -dx * inverseLength };
  });
}

export interface LaneOptions {
  /** Cap |curvature| at 1/MIN_CORNER_RADIUS. The physics lanes use it; curbs and bales don't. */
  capCurvature: boolean;
  /** Road height per centerline sample, units. Flat (all 0) if left out. */
  elevation?: Float64Array;
}

/** Builds a lane offset from a closed centerline along its normals. */
export function buildLane(
  centerline: readonly Vec2[],
  normals: readonly Vec2[],
  offset: number,
  { capCurvature, elevation }: LaneOptions,
): Lane {
  const n = centerline.length;
  const points = centerline.map((p, i) => ({
    x: p.x + normals[i].x * offset,
    z: p.z + normals[i].z * offset,
  }));

  const segmentLength = new Float64Array(n);
  const cumulative = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const next = points[(i + 1) % n];
    segmentLength[i] = Math.hypot(next.x - points[i].x, next.z - points[i].z);
    cumulative[i + 1] = cumulative[i] + segmentLength[i];
  }

  const heading = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    heading[i] = headingBetween(points[(i - 1 + n) % n], points[(i + 1) % n]);
  }

  // Curvature = change in heading ÷ distance covered, over the two segments around each sample.
  const rawCurvature = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const before = (i - 1 + n) % n;
    const after = (i + 1) % n;
    rawCurvature[i] =
      wrapAngle(heading[after] - heading[before]) / (segmentLength[before] + segmentLength[i]);
  }

  const curvature = smoothLoop(rawCurvature, CURVATURE_SMOOTHING_SAMPLES);
  if (capCurvature) {
    const maxCurvature = 1 / MIN_CORNER_RADIUS;
    for (let i = 0; i < n; i++) {
      curvature[i] = Math.sign(curvature[i]) * Math.min(Math.abs(curvature[i]), maxCurvature);
    }
  }

  const height = elevation ?? new Float64Array(n);
  const slope = new Float64Array(n);
  const rawVertical = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const before = (i - 1 + n) % n;
    const after = (i + 1) % n;
    slope[i] = (height[after] - height[before]) / (segmentLength[before] + segmentLength[i]);
    const gradeAhead = (height[after] - height[i]) / segmentLength[i];
    const gradeBehind = (height[i] - height[before]) / segmentLength[before];
    rawVertical[i] = (gradeAhead - gradeBehind) / ((segmentLength[before] + segmentLength[i]) / 2);
  }
  const verticalCurvature = smoothLoop(rawVertical, VERTICAL_CURVATURE_SMOOTHING_SAMPLES);

  return {
    points,
    count: n,
    segmentLength,
    cumulative,
    heading,
    rawCurvature,
    curvature,
    elevation: height,
    slope,
    verticalCurvature,
    length: cumulative[n],
  };
}

/** The lane at any distance; distances past the lap length (or negative) wrap around. */
export function sampleLane(lane: Lane, distance: number): LaneSample {
  const s = wrapDistance(distance, lane.length);
  // Binary search for the last sample whose cumulative distance is <= s.
  let low = 0;
  let high = lane.count - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (lane.cumulative[mid] <= s) low = mid;
    else high = mid - 1;
  }
  const i = low;
  const j = (i + 1) % lane.count;
  const f = (s - lane.cumulative[i]) / lane.segmentLength[i];
  const a = lane.points[i];
  const b = lane.points[j];
  return {
    index: i,
    x: a.x + (b.x - a.x) * f,
    z: a.z + (b.z - a.z) * f,
    heading: lane.heading[i] + wrapAngle(lane.heading[j] - lane.heading[i]) * f,
    curvature: lane.curvature[i] + (lane.curvature[j] - lane.curvature[i]) * f,
    elevation: lane.elevation[i] + (lane.elevation[j] - lane.elevation[i]) * f,
    slope: lane.slope[i] + (lane.slope[j] - lane.slope[i]) * f,
    verticalCurvature:
      lane.verticalCurvature[i] + (lane.verticalCurvature[j] - lane.verticalCurvature[i]) * f,
  };
}

/** Pitch of the road at a distance, radians: positive when it climbs in the driving direction. */
export function laneSlopeAngle(lane: Lane, distance: number): number {
  const ahead = sampleLane(lane, distance + PITCH_HALF_SPAN).elevation;
  const behind = sampleLane(lane, distance - PITCH_HALF_SPAN).elevation;
  return Math.atan2(ahead - behind, 2 * PITCH_HALF_SPAN);
}

/** Tightest radius of the raw (unsmoothed) curvature, units. */
export function tightestRawRadius(lane: Lane): number {
  let max = 0;
  for (const k of lane.rawCurvature) max = Math.max(max, Math.abs(k));
  return 1 / clamp(max, 1e-9, Infinity);
}
