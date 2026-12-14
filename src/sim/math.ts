// Small numeric helpers shared by the simulation and the renderer.

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Wraps an angle in radians into the range [-π, π]. */
export function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/** Wraps a distance into [0, length), also for negative inputs. */
export function wrapDistance(distance: number, length: number): number {
  return ((distance % length) + length) % length;
}

/** Moving average over ±radius samples, wrapping around a closed loop. */
export function smoothLoop(values: ArrayLike<number>, radius: number): Float64Array {
  const n = values.length;
  const smoothed = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let d = -radius; d <= radius; d++) sum += values[(i + d + n) % n];
    smoothed[i] = sum / (2 * radius + 1);
  }
  return smoothed;
}
