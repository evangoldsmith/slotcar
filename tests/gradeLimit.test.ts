// The grade limit that keeps Summit's road under 15% however steep the
// mountain is: steps stay within maxGrade × segment, flat input is untouched,
// and the loop wraps.

import { describe, expect, it } from 'vitest';
import { limitGrade } from '../src/sim/elevation';

const segments = (n: number, length = 1) => new Float64Array(n).fill(length);

function steepestStep(heights: Float64Array, segment: ArrayLike<number>): number {
  let max = 0;
  for (let i = 0; i < heights.length; i++) {
    const j = (i + 1) % heights.length;
    max = Math.max(max, Math.abs(heights[j] - heights[i]) / segment[i]);
  }
  return max;
}

describe('limitGrade', () => {
  it('keeps every step within maxGrade × segment length', () => {
    const n = 200;
    const heights = new Float64Array(n).map((_, i) => 20 * Math.exp(-(((i - 60) / 12) ** 2)));
    const segment = segments(n, 0.5);
    const limited = limitGrade(heights, segment, 0.15);
    expect(steepestStep(heights, segment)).toBeGreaterThan(0.15);
    expect(steepestStep(limited, segment)).toBeLessThanOrEqual(0.15 + 1e-9);
  });

  it('leaves a flat or gentle profile unchanged', () => {
    const flat = new Float64Array(50).fill(3);
    expect(limitGrade(flat, segments(50), 0.15)).toEqual(flat);
    const gentle = new Float64Array(50).map((_, i) => Math.sin((i / 50) * Math.PI * 2));
    expect(limitGrade(gentle, segments(50), 0.15)).toEqual(gentle);
  });

  it('reaches across the start of the loop', () => {
    // A steep hill just after the start line, its foot reaching back across the seam.
    const n = 200;
    const heights = new Float64Array(n).map((_, i) => {
      const d = Math.min(Math.abs(i - 30), n - Math.abs(i - 30));
      return 6 * Math.exp(-((d / 12) ** 2));
    });
    const limited = limitGrade(heights, segments(n), 0.15);
    expect(steepestStep(heights, segments(n))).toBeGreaterThan(0.4);
    expect(steepestStep(limited, segments(n))).toBeLessThanOrEqual(0.15 + 1e-9);
    expect(Math.abs(limited[n - 1] - limited[0])).toBeLessThanOrEqual(0.15 + 1e-9);
  });

  it('does not change its input', () => {
    const heights = Float64Array.from([0, 5, 0, 0]);
    limitGrade(heights, segments(4), 0.1);
    expect(Array.from(heights)).toEqual([0, 5, 0, 0]);
  });
});
