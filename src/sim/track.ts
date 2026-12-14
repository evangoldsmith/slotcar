// Builds everything the race needs from a track definition: the evenly
// sampled centerline, its normals, one lane per slot (with capped curvature
// for the physics) and an uncapped centerline lane that curbs and hay bales use.

import { buildLane, loopNormals, type Lane } from './lane';
import { evenlySpacedPoints } from './spline';
import type { Vec2 } from './vec';

/** Which set of surroundings the renderer builds around the track. */
export type TrackTheme = 'park' | 'workbench';

export interface TrackDefinition {
  readonly id: string;
  readonly name: string;
  readonly theme: TrackTheme;
  /** Loop of control points (x, z) joined by a closed centripetal Catmull-Rom spline. */
  readonly controlPoints: readonly Vec2[];
  /** Number of evenly spaced samples along the centerline. */
  readonly sampleCount: number;
  /** Width of the racing surface, units. */
  readonly width: number;
  /** Offset of each lane's slot from the centerline along the track normal, units. Lane 0 is the player's. */
  readonly laneOffsets: readonly number[];
}

/**
 * Pieces used to measure the curve's length before resampling. Fine enough
 * that samples are evenly spaced to well under 0.1% (see spline.ts).
 */
const ARC_LENGTH_DIVISIONS_PER_SAMPLE = 16;

export interface Track {
  readonly definition: TrackDefinition;
  /** Evenly spaced centerline samples, a closed loop starting at the start/finish line. */
  readonly centerline: readonly Vec2[];
  /** Unit normal at each centerline sample; lane offsets are measured along it. */
  readonly normals: readonly Vec2[];
  /** One lane per slot, curvature capped for the physics. Lane 0 is the player's. */
  readonly lanes: readonly Lane[];
  /** The centerline as a lane with smoothed but uncapped curvature, for curbs and bales. */
  readonly centerLane: Lane;
}

export function buildTrack(definition: TrackDefinition): Track {
  const centerline = evenlySpacedPoints(
    definition.controlPoints,
    definition.sampleCount,
    definition.sampleCount * ARC_LENGTH_DIVISIONS_PER_SAMPLE,
  );
  const normals = loopNormals(centerline);
  return {
    definition,
    centerline,
    normals,
    lanes: definition.laneOffsets.map((offset) =>
      buildLane(centerline, normals, offset, { capCurvature: true }),
    ),
    centerLane: buildLane(centerline, normals, 0, { capCurvature: false }),
  };
}
