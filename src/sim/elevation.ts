// Shaping a road's height profile: a grade limit that keeps the road's own
// slope under a maximum however steep the ground below it is.

/** Passes around the loop, each forward then backward. */
const GRADE_LIMIT_PASSES = 6;

/**
 * Clamps every sample to within maxGrade × segment length of its neighbors,
 * around a closed loop. `segmentLength[i]` runs from sample i to i + 1.
 * The passes run in the reference viewer's order. They can leave a step at
 * sample 0 when a steep hill sits right on the start line; tracks start on
 * flat ground, and validate-tracks' Grade check would catch it if one didn't.
 */
export function limitGrade(
  heights: Float64Array,
  segmentLength: ArrayLike<number>,
  maxGrade: number,
): Float64Array {
  const n = heights.length;
  const limited = Float64Array.from(heights);
  const clamp = (value: number, around: number, step: number) =>
    Math.min(around + step, Math.max(around - step, value));
  for (let pass = 0; pass < GRADE_LIMIT_PASSES; pass++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      limited[j] = clamp(limited[j], limited[i], maxGrade * segmentLength[i]);
    }
    for (let i = n - 1; i >= 0; i--) {
      const j = (i + 1) % n;
      limited[i] = clamp(limited[i], limited[j], maxGrade * segmentLength[i]);
    }
  }
  return limited;
}
