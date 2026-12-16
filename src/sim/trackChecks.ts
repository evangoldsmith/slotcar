// The rules every track must pass before it ships, used by
// tools/validate-track.ts and the track tests. Each check returns what it
// measured, so a failure says by how much.

import type { CarPhysics } from './carStats';
import { getCar, DEMO_CAR_ID } from './cars';
import { buildLane, type Lane } from './lane';
import { smoothLoop } from './math';
import { parsePath } from './path';
import { crossingPasses, START_MAX_BUMP } from './pathTrack';
import { footprintClearance } from './footprint';
import { buildScenery, distanceToCenterline, lakeClearance, PROP_RADIUS } from './scenery';
import { buildTrack, pathTrackDefinition, type Track } from './track';
import { mapToWorld, type TrackData } from './trackData';
import {
  CURVATURE_SMOOTHING_SAMPLES,
  LIFT_OFF_BRAKING,
  LIFT_OFF_BRAKING_PER_SPEED,
} from './tuning';

/** Limits from the spec and docs/handoff-pinewood.md. */
export const TRACK_RULES = {
  /** Lane lengths may differ by this share. */
  laneLengthBalance: 0.005,
  /** Ideal lap times per lane may differ by this share (the spec asks 0.5%; see the handoff). */
  lapTimeBalance: 0.01,
  /** Tightest corner radius per lane (smoothed, uncapped curvature), units. */
  minCornerRadius: 7.0,
  /** Gap between the bridge deck's underside and the lower road, units. */
  minBridgeClearance: 1.8,
  /** Away from the crossover, no two parts of the track closer than width plus this, units. */
  selfClearanceExtra: 2,
  /** Props must stand farther than this plus their own radius from the centerline, units. */
  propClearance: 3.4,
  /** The lake shore must stay this far from the road's edge, units. */
  lakeShoreGap: 2,
} as const;

/** Room each standing fan takes, units. */
const FAN_RADIUS = 0.3;

/** Depth of the bridge deck below the road surface, units. */
export const BRIDGE_DECK_DEPTH = 0.45;
/** Pairs of samples closer than this along the lap are the same stretch of road, units. */
const SAME_STRETCH = 20;
/** Around the crossover the two roads meet by design; self-clearance skips this radius, units. */
const CROSSOVER_EXCLUSION = 8;
/** Self-clearance compares every few samples, which is plenty at 0.19-unit spacing. */
const CLEARANCE_SAMPLE_STEP = 2;

export interface CheckResult {
  name: string;
  ok: boolean;
  /** What was measured, in words, e.g. "362.0 / 362.0 (0.00%)". */
  detail: string;
}

/** Smoothed but uncapped curvature radius at the tightest point of a lane, units. */
export function tightestCornerRadius(lane: Lane): number {
  const curvature = smoothLoop(lane.rawCurvature, CURVATURE_SMOOTHING_SAMPLES);
  let max = 0;
  for (const k of curvature) max = Math.max(max, Math.abs(k));
  return 1 / Math.max(max, 1e-9);
}

/**
 * The fastest lap a car could do in a lane: the grip-limited speed at every
 * sample, then braking passes backwards and acceleration passes forwards with
 * the sim's own lift-off braking and drive, seconds.
 */
export function idealLapTime(lane: Lane, physics: CarPhysics): number {
  const n = lane.count;
  const speed = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const k = Math.max(1e-4, Math.abs(lane.curvature[i]));
    speed[i] = Math.min(physics.topSpeed, Math.sqrt(physics.grip / k));
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const next = speed[(i + 1) % n];
      const braking = LIFT_OFF_BRAKING + LIFT_OFF_BRAKING_PER_SPEED * next;
      speed[i] = Math.min(speed[i], Math.sqrt(next * next + 2 * braking * lane.segmentLength[i]));
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const drive = physics.launchAcceleration * Math.max(0, 1 - speed[i] / physics.topSpeed);
      speed[j] = Math.min(
        speed[j],
        Math.sqrt(speed[i] * speed[i] + 2 * drive * lane.segmentLength[i]),
      );
    }
  }
  let time = 0;
  for (let i = 0; i < n; i++) {
    time += lane.segmentLength[i] / ((speed[i] + speed[(i + 1) % n]) / 2);
  }
  return time;
}

/** Smallest gap between two parts of the track, away from the crossover, units. */
export function selfClearance(
  track: Track,
  crossingPoint: { x: number; z: number } | null,
): number {
  const points = track.centerline;
  const lane = track.centerLane;
  const n = points.length;
  const nearCrossing = (i: number) =>
    crossingPoint !== null &&
    Math.hypot(points[i].x - crossingPoint.x, points[i].z - crossingPoint.z) < CROSSOVER_EXCLUSION;
  let best = Infinity;
  for (let i = 0; i < n; i += CLEARANCE_SAMPLE_STEP) {
    if (nearCrossing(i)) continue;
    for (let j = i + CLEARANCE_SAMPLE_STEP; j < n; j += CLEARANCE_SAMPLE_STEP) {
      const along = Math.abs(lane.cumulative[i] - lane.cumulative[j]);
      if (Math.min(along, lane.length - along) < SAME_STRETCH || nearCrossing(j)) continue;
      best = Math.min(best, Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z));
    }
  }
  return best;
}

const fixed = (value: number, digits = 1) => value.toFixed(digits);
const percent = (a: number, b: number) => Math.abs(a - b) / Math.min(a, b);

/** Runs every rule on a track file. Never throws: a broken file fails the first check instead. */
export function checkTrack(data: TrackData): CheckResult[] {
  const results: CheckResult[] = [];
  const add = (name: string, ok: boolean, detail: string) => results.push({ name, ok, detail });

  try {
    parsePath(data.path);
  } catch (error) {
    add('Path', false, String((error as Error).message));
    return results;
  }
  add('Path', true, 'parses and closes');

  let track: Track;
  try {
    track = buildTrack(pathTrackDefinition(data));
  } catch (error) {
    add('Crossover', false, String((error as Error).message));
    return results;
  }

  const [lane0, lane1] = track.lanes;
  add(
    'Lane length balance',
    percent(lane0.length, lane1.length) <= TRACK_RULES.laneLengthBalance,
    `${fixed(lane0.length)} / ${fixed(lane1.length)} (${fixed(percent(lane0.length, lane1.length) * 100, 2)}%)`,
  );

  const physics = getCar(DEMO_CAR_ID).physics;
  const [time0, time1] = [idealLapTime(lane0, physics), idealLapTime(lane1, physics)];
  add(
    'Lap time balance',
    percent(time0, time1) <= TRACK_RULES.lapTimeBalance,
    `${fixed(time0, 2)} s / ${fixed(time1, 2)} s (${fixed(percent(time0, time1) * 100, 2)}%)`,
  );

  const radii = track.definition.laneOffsets.map((offset) =>
    tightestCornerRadius(
      buildLane(track.centerline, track.normals, offset, { capCurvature: false }),
    ),
  );
  add(
    'Tightest corner',
    radii.every((r) => r >= TRACK_RULES.minCornerRadius),
    `radius ${radii.map((r) => fixed(r)).join(' / ')} (at least ${TRACK_RULES.minCornerRadius})`,
  );

  const crossingPoint = data.crossover ? mapToWorld(data, data.crossover.at) : null;
  if (track.crossing && crossingPoint) {
    add('Crossover', true, 'two passes, one matches upperHeading');
    const { upper, lower } = track.crossing;
    const clearance = track.elevation[upper] - BRIDGE_DECK_DEPTH - track.elevation[lower];
    add(
      'Bridge clearance',
      clearance >= TRACK_RULES.minBridgeClearance,
      `${fixed(clearance, 2)} under the deck (at least ${TRACK_RULES.minBridgeClearance})`,
    );
  } else {
    const passes = crossingPoint ? crossingPasses(track.centerline, crossingPoint).length : 0;
    add('Crossover', !data.crossover, data.crossover ? `${passes} passes found` : 'none');
  }

  const minGap = data.width + TRACK_RULES.selfClearanceExtra;
  const gap = selfClearance(track, crossingPoint);
  add('Self-clearance', gap >= minGap, `${fixed(gap)} at the closest (at least ${fixed(minGap)})`);

  add(
    'Start',
    track.bump[0] < START_MAX_BUMP,
    track.bump[0] < START_MAX_BUMP ? 'on the ground' : `raised ${fixed(track.bump[0], 2)}`,
  );

  const scenery = buildScenery(data, track);
  let worst = { margin: Infinity, what: 'none' };
  for (const prop of scenery.props) {
    const margin =
      distanceToCenterline(track, prop.at) -
      TRACK_RULES.propClearance -
      PROP_RADIUS[prop.kind] * prop.scale;
    if (margin < worst.margin) worst = { margin, what: prop.kind };
  }
  for (const crowd of scenery.crowds) {
    for (const fan of crowd.fans) {
      const margin = distanceToCenterline(track, fan.at) - TRACK_RULES.propClearance - FAN_RADIUS;
      if (margin < worst.margin) worst = { margin, what: 'crowd' };
    }
  }
  const buildings = [
    ...scenery.grandstands.map((stand) => ({ what: 'grandstand', footprint: stand })),
    ...(scenery.pits ? [{ what: 'pits', footprint: scenery.pits }] : []),
  ];
  for (const { what, footprint } of buildings) {
    const margin = footprintClearance(track, footprint) - TRACK_RULES.propClearance;
    if (margin < worst.margin) worst = { margin, what };
  }
  add('Props', worst.margin > 0, `closest margin ${fixed(worst.margin)} (${worst.what})`);
  if (scenery.lake) {
    const gap = lakeClearance(track, scenery.lake) - data.width / 2;
    add(
      'Lake',
      gap >= TRACK_RULES.lakeShoreGap,
      `${fixed(gap)} from the road's edge (at least ${TRACK_RULES.lakeShoreGap})`,
    );
  }
  return results;
}
