// The demo circuit: a single flat loop with two lanes. Its control points and
// scale are copied from the original demo. In M2 tracks move to JSON files.

import type { Vec2 } from './vec';

export interface TrackDefinition {
  /** Loop of control points (x, z) joined by a closed centripetal Catmull-Rom spline. */
  readonly controlPoints: readonly Vec2[];
  /** Number of evenly spaced samples along the centerline. */
  readonly sampleCount: number;
  /** Width of the racing surface, units. */
  readonly width: number;
  /** Offset of each lane's slot from the centerline along the track normal, units. Lane 0 is the player's. */
  readonly laneOffsets: readonly number[];
}

/** The demo's control points before scaling (the demo's `RAW`). */
const DEMO_CONTROL_POINTS: readonly (readonly [number, number])[] = [
  [-30, 18],
  [0, 20],
  [22, 20],
  [33, 13],
  [34, 3],
  [27, -5],
  [24, -13],
  [18, -19],
  [8, -24],
  [-2, -25],
  [-12, -20],
  [-22, -21],
  [-32, -16],
  [-37, -4],
  [-37, 9],
];

/** Uniform scale applied to the control points (the demo's `SC`). */
const DEMO_SCALE = 1.35;

export const demoTrack: TrackDefinition = {
  controlPoints: DEMO_CONTROL_POINTS.map(([x, z]) => ({ x: x * DEMO_SCALE, z: z * DEMO_SCALE })),
  sampleCount: 1600,
  width: 4.8,
  laneOffsets: [1.2, -1.2],
};
