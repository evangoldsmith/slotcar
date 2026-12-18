// Track centerlines drawn as SVG-style paths in map units: parsing the path
// into a closed polyline, resampling it at even spacing, and smoothing it.
// Only absolute M, L, C (cubic), Q (quadratic) and Z commands are allowed.

/** A point in map units: (x, y), with y pointing down the map. */
export type MapPoint = readonly [number, number];

/** Straight lines are split into pieces no longer than this, map units. */
const LINE_PIECE = 3;
/** Points per cubic Bezier segment. */
const CUBIC_STEPS = 30;
/** Points per quadratic Bezier segment. */
const QUADRATIC_STEPS = 20;
/** First and last points closer than this are the same point, map units. */
const CLOSE_TOLERANCE = 0.01;

/**
 * Turns a path string into a closed polyline. The path must start with M and
 * end with Z; the closing point is dropped so the loop has no duplicate.
 * With `closed` false (scenery such as a riverbed) the path may stay open.
 */
export function parsePath(path: string, closed = true): MapPoint[] {
  const unknown = path.match(/[^MLCQZ\d\s.,-]/);
  if (unknown) throw new Error(`Path command "${unknown[0]}" is not supported (use M L C Q Z)`);
  const tokens = path.match(/[MLCQZ]|-?\d*\.?\d+/g) ?? [];
  if (tokens[0] !== 'M') throw new Error('Path must start with M');
  if (closed && tokens[tokens.length - 1] !== 'Z')
    throw new Error('Path must end with Z to close the loop');

  const points: MapPoint[] = [];
  let i = 0;
  let command = 'M';
  let current: MapPoint = [0, 0];
  let start: MapPoint = [0, 0];
  const number = (): number => {
    const token = tokens[i++];
    const value = Number(token);
    if (token === undefined || Number.isNaN(value)) {
      throw new Error(`Path command ${command} is missing a number`);
    }
    return value;
  };
  const point = (): MapPoint => [number(), number()];
  const lineTo = (to: MapPoint) => {
    const pieces = Math.max(
      1,
      Math.ceil(Math.hypot(to[0] - current[0], to[1] - current[1]) / LINE_PIECE),
    );
    for (let s = 1; s <= pieces; s++) {
      points.push([
        current[0] + ((to[0] - current[0]) * s) / pieces,
        current[1] + ((to[1] - current[1]) * s) / pieces,
      ]);
    }
    current = to;
  };

  while (i < tokens.length) {
    if (/[MLCQZ]/.test(tokens[i])) command = tokens[i++];
    if (command === 'M') {
      current = start = point();
      points.push(current);
      command = 'L'; // Numbers after M continue as lines, as in SVG.
    } else if (command === 'L') {
      lineTo(point());
    } else if (command === 'C') {
      const [a, b, to] = [point(), point(), point()];
      for (let s = 1; s <= CUBIC_STEPS; s++) {
        const t = s / CUBIC_STEPS;
        const u = 1 - t;
        const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        points.push([
          w[0] * current[0] + w[1] * a[0] + w[2] * b[0] + w[3] * to[0],
          w[0] * current[1] + w[1] * a[1] + w[2] * b[1] + w[3] * to[1],
        ]);
      }
      current = to;
    } else if (command === 'Q') {
      const [a, to] = [point(), point()];
      for (let s = 1; s <= QUADRATIC_STEPS; s++) {
        const t = s / QUADRATIC_STEPS;
        const u = 1 - t;
        points.push([
          u * u * current[0] + 2 * u * t * a[0] + t * t * to[0],
          u * u * current[1] + 2 * u * t * a[1] + t * t * to[1],
        ]);
      }
      current = to;
    } else if (command === 'Z') {
      lineTo(start);
      command = 'M';
    }
  }

  if (!closed) return points;
  const first = points[0];
  const last = points[points.length - 1];
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) < CLOSE_TOLERANCE) points.pop();
  if (points.length < 3) throw new Error('Path has too few points to make a loop');
  return points;
}

/** Points spaced evenly every ~`step` along a closed polyline (the count is rounded). */
export function resampleClosed(points: readonly MapPoint[], step: number): MapPoint[] {
  const n = points.length;
  const cumulative = [0];
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    cumulative.push(cumulative[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cumulative[n];
  const count = Math.round(length / step);
  const out: MapPoint[] = [];
  let j = 0;
  for (let k = 0; k < count; k++) {
    const s = (k * length) / count;
    while (cumulative[j + 1] < s) j++;
    const a = points[j];
    const b = points[(j + 1) % n];
    const f = (s - cumulative[j]) / (cumulative[j + 1] - cumulative[j] || 1);
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

/** `passes` rounds of a ±`radius` moving average over a closed loop of points. */
export function smoothClosed(
  points: readonly MapPoint[],
  passes: number,
  radius: number,
): MapPoint[] {
  let current: readonly MapPoint[] = points;
  const n = points.length;
  for (let pass = 0; pass < passes; pass++) {
    const source = current;
    current = source.map((_, i) => {
      let x = 0;
      let y = 0;
      for (let d = -radius; d <= radius; d++) {
        const q = source[(i + d + n) % n];
        x += q[0];
        y += q[1];
      }
      return [x / (2 * radius + 1), y / (2 * radius + 1)] as const;
    });
  }
  return [...current];
}
