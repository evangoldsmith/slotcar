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
