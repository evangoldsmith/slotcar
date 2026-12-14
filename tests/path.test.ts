// The path parser and resampler that turn a track's SVG-style path into an
// evenly spaced closed loop.

import { describe, expect, it } from 'vitest';
import { parsePath, resampleClosed, smoothClosed } from '../src/sim/path';

const length = (pts: readonly (readonly [number, number])[]) =>
  pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  });

describe('parsePath', () => {
  it('splits lines into pieces of at most 3 map units and drops the closing duplicate', () => {
    const pts = parsePath('M 0 0 L 9 0 L 9 6 Z');
    expect(pts[0]).toEqual([0, 0]);
    expect(pts).toContainEqual([9, 0]);
    expect(pts).toContainEqual([9, 6]);
    expect(pts[pts.length - 1]).not.toEqual([0, 0]);
    expect(Math.max(...length(pts))).toBeLessThanOrEqual(3 + 1e-9);
  });

  it('follows cubic and quadratic curves through their end points', () => {
    const pts = parsePath('M 0 0 C 10 0 10 10 0 10 Q -10 5 0 0 Z');
    expect(pts).toContainEqual([0, 10]);
    // The cubic bulges out to x = 7.5 at its middle.
    expect(Math.max(...pts.map((p) => p[0]))).toBeCloseTo(7.5, 6);
    expect(Math.min(...pts.map((p) => p[0]))).toBeCloseTo(-5, 6);
  });

  it('rejects paths that are not closed or use other commands', () => {
    expect(() => parsePath('M 0 0 L 10 0 L 10 10')).toThrow(/end with Z/);
    expect(() => parsePath('M 0 0 A 5 5 0 0 1 10 0 Z')).toThrow(/"A" is not supported/);
    expect(() => parsePath('L 0 0 Z')).toThrow(/start with M/);
    expect(() => parsePath('M 0 0 L 5 Z')).toThrow(/missing a number/);
  });
});

describe('resampleClosed', () => {
  it('spaces points evenly to within 1%', () => {
    // A smooth closed loop (a circle of radius 50 from four cubic arcs) with a straight between.
    const k = 27.6;
    const pts = resampleClosed(
      parsePath(
        `M 50 0 C 50 ${k} ${k} 50 0 50 C ${-k} 50 -50 ${k} -50 0 C -50 ${-k} ${-k} -50 0 -50 C ${k} -50 50 ${-k} 50 0 Z`,
      ),
      1.2,
    );
    const gaps = length(pts);
    const mean = gaps.reduce((a, b) => a + b) / gaps.length;
    for (const gap of gaps) expect(Math.abs(gap / mean - 1)).toBeLessThan(0.01);
    expect(mean).toBeCloseTo(1.2, 1);
  });

  it('smoothing keeps a straight edge straight and rounds corners', () => {
    const square = resampleClosed(parsePath('M 0 0 L 30 0 L 30 30 L 0 30 Z'), 1);
    const smooth = smoothClosed(square, 2, 2);
    expect(smooth).toHaveLength(square.length);
    const middleOfEdge = smooth[15];
    expect(middleOfEdge[1]).toBeCloseTo(0, 9);
    const corner = smooth[30];
    expect(corner[0]).toBeLessThan(30);
    expect(corner[1]).toBeGreaterThan(0);
  });
});
