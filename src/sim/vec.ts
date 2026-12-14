// The few vector helpers the simulation needs. The track lies in the x/z
// plane (y is up, as in three.js), so 2D points are `{ x, z }`.

/** A point or direction on the ground plane. */
export interface Vec2 {
  x: number;
  z: number;
}

/** A point or direction in 3D, used while a car tumbles off the track. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z };
}

export function setVec3(target: Vec3, x: number, y: number, z: number): Vec3 {
  target.x = x;
  target.y = y;
  target.z = z;
  return target;
}

/** Straight-line distance between two ground points. */
export function distance2(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

/** Squared distance, matching three.js `Vector3.distanceToSquared` with y = 0. */
export function distanceSquared2(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

/**
 * Heading of the direction from `a` to `b`, in radians.
 * 0 points along +z; positive angles turn toward +x (three.js `rotation.y`).
 */
export function headingBetween(a: Vec2, b: Vec2): number {
  return Math.atan2(b.x - a.x, b.z - a.z);
}
