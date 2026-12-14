// Closed centripetal Catmull-Rom spline through a loop of control points, and
// resampling it into points spaced evenly along its length. This is a port of
// three.js's CatmullRomCurve3 (closed, 'centripetal') and Curve.getSpacedPoints,
// because the simulation may not import three.js.

import { distanceSquared2, type Vec2 } from './vec';

/** Centripetal parameterization: knot spacing grows with distance^0.5, i.e. (distance²)^0.25. */
const CENTRIPETAL_POWER = 0.25;
/** Knot gaps smaller than this are treated as repeated points (as three.js does). */
const REPEATED_POINT_EPSILON = 1e-4;

/** Cubic p(t) = c0 + c1·t + c2·t² + c3·t³ for one coordinate of one spline segment. */
interface Cubic {
  c0: number;
  c1: number;
  c2: number;
  c3: number;
}

/** Non-uniform Catmull-Rom cubic between x1 and x2, given neighbors and knot gaps. */
function nonUniformCatmullRom(
  x0: number,
  x1: number,
  x2: number,
  x3: number,
  dt0: number,
  dt1: number,
  dt2: number,
): Cubic {
  // Tangents at x1 and x2 for the parameter range [t1, t2], rescaled to [0, 1].
  const tangent1 = ((x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1) * dt1;
  const tangent2 = ((x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2) * dt1;
  return {
    c0: x1,
    c1: tangent1,
    c2: -3 * x1 + 3 * x2 - 2 * tangent1 - tangent2,
    c3: 2 * x1 - 2 * x2 + tangent1 + tangent2,
  };
}

function evaluateCubic(c: Cubic, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return c.c0 + c.c1 * t + c.c2 * t2 + c.c3 * t3;
}

/**
 * Point on the closed curve at parameter t in [0, 1]. The parameter runs
 * evenly through the control points, not evenly along the length.
 */
export function pointOnClosedSpline(controlPoints: readonly Vec2[], t: number): Vec2 {
  const count = controlPoints.length;
  const p = count * t;
  let segment = Math.floor(p);
  const weight = p - segment;
  if (segment <= 0) segment += (Math.floor(Math.abs(segment) / count) + 1) * count;

  const p0 = controlPoints[(segment - 1) % count];
  const p1 = controlPoints[segment % count];
  const p2 = controlPoints[(segment + 1) % count];
  const p3 = controlPoints[(segment + 2) % count];

  let dt0 = Math.pow(distanceSquared2(p0, p1), CENTRIPETAL_POWER);
  let dt1 = Math.pow(distanceSquared2(p1, p2), CENTRIPETAL_POWER);
  let dt2 = Math.pow(distanceSquared2(p2, p3), CENTRIPETAL_POWER);
  if (dt1 < REPEATED_POINT_EPSILON) dt1 = 1.0;
  if (dt0 < REPEATED_POINT_EPSILON) dt0 = dt1;
  if (dt2 < REPEATED_POINT_EPSILON) dt2 = dt1;

  return {
    x: evaluateCubic(nonUniformCatmullRom(p0.x, p1.x, p2.x, p3.x, dt0, dt1, dt2), weight),
    z: evaluateCubic(nonUniformCatmullRom(p0.z, p1.z, p2.z, p3.z, dt0, dt1, dt2), weight),
  };
}

/**
 * Cumulative length of the curve measured over `divisions` straight pieces.
 * Entry i is the length from t = 0 to t = i / divisions.
 */
export function arcLengthTable(controlPoints: readonly Vec2[], divisions: number): number[] {
  const table = [0];
  let last = pointOnClosedSpline(controlPoints, 0);
  let sum = 0;
  for (let d = 1; d <= divisions; d++) {
    const current = pointOnClosedSpline(controlPoints, d / divisions);
    sum += Math.sqrt(distanceSquared2(current, last));
    table.push(sum);
    last = current;
  }
  return table;
}

/** Curve parameter t at fraction u (0..1) of the total length, by binary search in the table. */
function parameterAtLengthFraction(table: readonly number[], u: number): number {
  const last = table.length - 1;
  const target = u * table[last];
  let low = 0;
  let high = last;
  while (low <= high) {
    const i = Math.floor(low + (high - low) / 2);
    const comparison = table[i] - target;
    if (comparison < 0) low = i + 1;
    else if (comparison > 0) high = i - 1;
    else {
      high = i;
      break;
    }
  }
  const i = high;
  if (table[i] === target) return i / last;
  const fraction = (target - table[i]) / (table[i + 1] - table[i]);
  return (i + fraction) / last;
}

/**
 * Resamples the closed curve into `count` points spaced evenly along its
 * length, starting at the first control point. The loop is not repeated: the
 * last point is followed by the first.
 *
 * `arcLengthDivisions` sets how finely the length is measured. three.js uses
 * 200, which leaves the spacing uneven by up to ±17% on the demo track; the
 * game uses a much finer table so every sample is the same distance apart.
 */
export function evenlySpacedPoints(
  controlPoints: readonly Vec2[],
  count: number,
  arcLengthDivisions: number,
): Vec2[] {
  const table = arcLengthTable(controlPoints, arcLengthDivisions);
  const points: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    points.push(pointOnClosedSpline(controlPoints, parameterAtLengthFraction(table, i / count)));
  }
  return points;
}
