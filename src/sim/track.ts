// Builds everything the race needs from a track definition: the evenly
// sampled centerline, its normals and road height, one lane per slot (with
// capped curvature for the physics) and an uncapped centerline lane that curbs
// and hay bales use. Two kinds of definition produce the same Track: the demo
// circuit's spline (flat) and the JSON tracks drawn as paths (see pathTrack.ts).

import { createFloor, type Floor } from './floor';
import { buildLane, loopNormals, type Lane } from './lane';
import { buildPathTrackGeometry } from './pathTrack';
import { evenlySpacedPoints } from './spline';
import { createTerrain, type Terrain } from './terrain';
import type { TrackData, TrackTheme } from './trackData';
import type { Vec2 } from './vec';

interface TrackDefinitionBase {
  readonly id: string;
  readonly name: string;
  /** Which surroundings the renderer builds around the track. */
  readonly theme: TrackTheme;
  /** Race length, laps. */
  readonly laps: number;
  /** Width of the racing surface, units. */
  readonly width: number;
  /** Offset of each lane's slot from the centerline along the track normal, units. Lane 0 is the player's. */
  readonly laneOffsets: readonly number[];
}

/** The demo circuit: a flat closed Catmull-Rom spline through control points. */
export interface SplineTrackDefinition extends TrackDefinitionBase {
  readonly kind: 'spline';
  /** Loop of control points (x, z) joined by a closed centripetal Catmull-Rom spline. */
  readonly controlPoints: readonly Vec2[];
  /** Number of evenly spaced samples along the centerline. */
  readonly sampleCount: number;
}

/** A track loaded from data/tracks/*.json. */
export interface PathTrackDefinition extends TrackDefinitionBase {
  readonly kind: 'path';
  readonly data: TrackData;
}

export type TrackDefinition = SplineTrackDefinition | PathTrackDefinition;

/** The two centerline samples where the track crosses itself. */
export interface TrackCrossing {
  /** Sample index of the pass that goes over the bridge. */
  readonly upper: number;
  /** Sample index of the pass that goes under it. */
  readonly lower: number;
}

/** The centerline and its heights, before lanes are built. Sample 0 is on the start line. */
export interface TrackGeometry {
  readonly centerline: readonly Vec2[];
  readonly normals: readonly Vec2[];
  /** Road height per sample, units. */
  readonly elevation: Float64Array;
  /** The bridge's raise per sample before smoothing, units (0 away from a crossover). */
  readonly bump: Float64Array;
  readonly crossing: TrackCrossing | null;
  /** True for samples on the lower road under a tunnel's roof. */
  readonly inTunnel: readonly boolean[];
}

/**
 * Pieces used to measure the curve's length before resampling. Fine enough
 * that samples are evenly spaced to well under 0.1% (see spline.ts).
 */
const ARC_LENGTH_DIVISIONS_PER_SAMPLE = 16;

export interface Track extends TrackGeometry {
  readonly definition: TrackDefinition;
  /** One lane per slot, curvature capped for the physics. Lane 0 is the player's. */
  readonly lanes: readonly Lane[];
  /** The centerline as a lane with smoothed but uncapped curvature, for curbs and bales. */
  readonly centerLane: Lane;
  /** Lap length of the centerline, units. */
  readonly length: number;
  /** The ground around the track: flat, or a hillside with the road's ledge cut in. */
  readonly terrain: Terrain;
  /** What a tumbling car lands on: the road, bridge decks and the ground as drawn. */
  readonly floor: Floor;
}

const FLAT_TERRAIN: Terrain = { natural: () => 0, height: () => 0 };

function splineGeometry(definition: SplineTrackDefinition): TrackGeometry {
  const centerline = evenlySpacedPoints(
    definition.controlPoints,
    definition.sampleCount,
    definition.sampleCount * ARC_LENGTH_DIVISIONS_PER_SAMPLE,
  );
  const n = centerline.length;
  return {
    centerline,
    normals: loopNormals(centerline),
    elevation: new Float64Array(n),
    bump: new Float64Array(n),
    crossing: null,
    inTunnel: new Array<boolean>(n).fill(false),
  };
}

export function buildTrack(definition: TrackDefinition): Track {
  const geometry =
    definition.kind === 'spline'
      ? splineGeometry(definition)
      : buildPathTrackGeometry(definition.data);
  const { centerline, normals, elevation } = geometry;
  const centerLane = buildLane(centerline, normals, 0, { capCurvature: false, elevation });
  const data = definition.kind === 'path' ? definition.data : null;
  const terrain = data ? createTerrain(data, geometry) : FLAT_TERRAIN;
  return {
    ...geometry,
    definition,
    lanes: definition.laneOffsets.map((offset) =>
      buildLane(centerline, normals, offset, { capCurvature: true, elevation }),
    ),
    centerLane,
    length: centerLane.length,
    terrain,
    floor: createFloor({ ...geometry, centerLane }, definition.width, terrain.height, data),
  };
}

/** A track definition for a parsed JSON track. */
export function pathTrackDefinition(data: TrackData): PathTrackDefinition {
  return {
    kind: 'path',
    id: data.id,
    name: data.name,
    theme: data.theme,
    laps: data.laps,
    width: data.width,
    laneOffsets: data.lanes,
    data,
  };
}
