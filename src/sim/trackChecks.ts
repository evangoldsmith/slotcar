// The rules every track must pass before it ships, used by
// tools/validate-track.ts and the track tests. Each check returns what it
// measured, so a failure says by how much.

import type { CarPhysics } from './carStats';
import { getCar, DEMO_CAR_ID } from './cars';
import { driving } from './driving';
import { buildLane, type Lane } from './lane';
import { smoothLoop } from './math';
import { parsePath } from './path';
import { cornerLoad, effectiveGrip, settledSlip, steadyLoadLimit } from './physics';
import { crossingPasses, START_MAX_BUMP } from './pathTrack';
import { footprintClearance } from './footprint';
import { buildScenery, distanceToCenterline, lakeClearance, PROP_RADIUS } from './scenery';
import { CACTUS_RADIUS, desertLayout } from './themes/desertLayout';
import { fairgroundLayout } from './themes/fairgroundLayout';
import { buildTrack, pathTrackDefinition, type Track } from './track';
import { townBuildings } from './town';
import { mapToWorld, type TrackData } from './trackData';
import { CURVATURE_SMOOTHING_SAMPLES, GRAVITY, MAX_DIP_GRIP, PACE } from './tuning';

/** Limits from the spec and docs/handoff-pinewood.md. */
export const TRACK_RULES = {
  /** Lane lengths may differ by this share. */
  laneLengthBalance: 0.005,
  /** Ideal lap times per lane may differ by this share (the spec asks 0.5%; see the handoff). */
  lapTimeBalance: 0.01,
  /** The centerline's tightest radius must exceed this, or the inner border folds over itself, units. */
  minRibbonRadius: 3.4,
  /** Gap between the bridge deck's underside and the lower road, units. */
  minBridgeClearance: 1.5,
  /** Away from the crossover, no two parts of the track closer than width plus this, units. */
  selfClearanceExtra: 2,
  /** Props must stand farther than this plus their own radius from the centerline, units. */
  propClearance: 3.4,
  /** The lake shore must stay this far from the road's edge, units. */
  lakeShoreGap: 2,
  /** The overpass deck's underside must clear a tunnel's roof by this much, units. */
  tunnelRoofGap: 0.05,
} as const;

/** Room each standing fan takes, units. */
const FAN_RADIUS = 0.3;

/** Depth of the bridge deck below the road surface, units. */
export const BRIDGE_DECK_DEPTH = 0.3;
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

/** Slowest speed the ideal lap assumes, so a stall on a climb cannot divide by zero, units/s. */
const IDEAL_LAP_MIN_SPEED = 1;

/**
 * Fastest speed at which a corner holds, in a slide that has levelled out at
 * the car's slip limit if slides settle, with grip scaled by the crest or dip
 * (grip × (1 + v² kv / g), capped at MAX_DIP_GRIP × grip) and kept under the
 * crest lift speed, units/s.
 */
function holdingSpeed(curvature: number, vertical: number, physics: CarPhysics): number {
  const k = Math.max(1e-4, Math.abs(curvature));
  const grip = physics.grip * steadyLoadLimit(physics);
  const denominator = k - (grip * vertical) / GRAVITY;
  let speed = denominator > 0 ? Math.sqrt(grip / denominator) : physics.topSpeed;
  speed = Math.min(speed, Math.sqrt((grip * MAX_DIP_GRIP) / k));
  if (vertical < 0) speed = Math.min(speed, crestLiftSpeedAt(vertical));
  return Math.min(physics.topSpeed, speed);
}

/** Speed at which a crest of this vertical curvature lifts a car out of the slot, units/s. */
function crestLiftSpeedAt(vertical: number): number {
  return vertical < 0 ? Math.sqrt(GRAVITY / -vertical) : Infinity;
}

/**
 * The fastest lap a car could do in a lane: the grip-limited speed at every
 * sample, then braking passes backwards and acceleration passes forwards with
 * the sim's own lift-off braking and drive, less what a slide scrubs off,
 * seconds. With `slope` the lap also
 * feels gravity on climbs and descents and grip over crests and dips.
 */
export function idealLapTime(lane: Lane, physics: CarPhysics, slope = false): number {
  const n = lane.count;
  const speed = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    speed[i] = slope
      ? holdingSpeed(lane.curvature[i], lane.verticalCurvature[i], physics)
      : holdingSpeed(lane.curvature[i], 0, physics);
  }
  /** What the slide at this speed scrubs off, units/s². */
  const scrub = (i: number) => {
    const grip = effectiveGrip(physics.grip, speed[i], slope ? lane.verticalCurvature[i] : 0);
    const load = cornerLoad(speed[i], lane.curvature[i], grip);
    return load > 1 ? driving.slideDrag * settledSlip(load) : 0;
  };
  const gravity = (i: number) => (slope ? GRAVITY * lane.slope[i] : 0);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const next = speed[(i + 1) % n];
      const braking =
        driving.liftOffBraking +
        driving.liftOffBrakingPerSpeed * next +
        gravity(i) +
        scrub((i + 1) % n);
      speed[i] = Math.min(
        speed[i],
        Math.sqrt(Math.max(0, next * next + 2 * braking * lane.segmentLength[i])),
      );
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const drive =
        physics.launchAcceleration * Math.max(0, 1 - speed[i] / physics.topSpeed) -
        gravity(i) -
        scrub(i);
      speed[j] = Math.min(
        speed[j],
        Math.sqrt(
          Math.max(
            IDEAL_LAP_MIN_SPEED ** 2,
            speed[i] * speed[i] + 2 * drive * lane.segmentLength[i],
          ),
        ),
      );
    }
  }
  let time = 0;
  for (let i = 0; i < n; i++) {
    time += lane.segmentLength[i] / ((speed[i] + speed[(i + 1) % n]) / 2);
  }
  return time;
}

/** Steepest grade along a lane, as a percentage (rise over run × 100). */
export function steepestGradePct(lane: Lane): number {
  let max = 0;
  for (const s of lane.slope) max = Math.max(max, Math.abs(s));
  return max * 100;
}

/** Lowest speed at which any crest of the lane lifts a car out of the slot, units/s. */
export function crestLiftSpeed(lane: Lane): number {
  let min = Infinity;
  for (const kv of lane.verticalCurvature) min = Math.min(min, crestLiftSpeedAt(kv));
  return min;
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
  const laneBalance = data.rules.laneLengthBalance ?? TRACK_RULES.laneLengthBalance;
  add(
    'Lane length balance',
    percent(lane0.length, lane1.length) <= laneBalance,
    `${fixed(lane0.length)} / ${fixed(lane1.length)} (${fixed(percent(lane0.length, lane1.length) * 100, 2)}%, at most ${fixed(laneBalance * 100, 1)}%)`,
  );

  const physics = getCar(DEMO_CAR_ID).physics;
  for (const slope of [false, true]) {
    const [time0, time1] = [
      idealLapTime(lane0, physics, slope),
      idealLapTime(lane1, physics, slope),
    ];
    add(
      slope ? 'Lap time balance, with slope' : 'Lap time balance, flat',
      percent(time0, time1) <= TRACK_RULES.lapTimeBalance,
      `${fixed(time0, 2)} s / ${fixed(time1, 2)} s (${fixed(percent(time0, time1) * 100, 2)}%)`,
    );
  }

  const unCapped = (offset: number) =>
    buildLane(track.centerline, track.normals, offset, { capCurvature: false });
  const radii = track.definition.laneOffsets.map((offset) =>
    tightestCornerRadius(unCapped(offset)),
  );
  const { minRadius, maxGradePct } = data.rules;
  // The rule is for cars at PACE 1; slower cars need less.
  const minCrestLiftSpeed = data.rules.minCrestLiftSpeed * PACE;
  add(
    'Tightest corner',
    radii.every((r) => r >= minRadius),
    `radius ${radii.map((r) => fixed(r)).join(' / ')} (at least ${minRadius})`,
  );
  const ribbon = tightestCornerRadius(unCapped(0));
  add(
    'Ribbon fold',
    ribbon > TRACK_RULES.minRibbonRadius,
    `centerline radius ${fixed(ribbon)} (more than ${TRACK_RULES.minRibbonRadius})`,
  );

  const grades = track.lanes.map(steepestGradePct);
  add(
    'Grade',
    grades.every((g) => g <= maxGradePct),
    `${grades.map((g) => `${fixed(g)}%`).join(' / ')} (at most ${maxGradePct}%)`,
  );
  const lifts = track.lanes.map(crestLiftSpeed);
  add(
    'Crest lift speed',
    lifts.every((v) => v >= minCrestLiftSpeed),
    `${lifts.map((v) => (Number.isFinite(v) ? fixed(v) : 'none')).join(' / ')} (at least ${fixed(minCrestLiftSpeed)})`,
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
    // Only where the tunnel runs under the bridge (Harbor's does; Desert's is elsewhere).
    if (data.tunnel && track.inTunnel[lower]) {
      const underside = track.elevation[upper] - BRIDGE_DECK_DEPTH;
      const roofTop = track.elevation[lower] + data.tunnel.wallHeight + data.tunnel.roofThickness;
      const needed = roofTop + TRACK_RULES.tunnelRoofGap;
      add(
        'Overpass over tunnel',
        underside >= needed,
        `deck underside ${fixed(underside, 2)} (at least ${fixed(needed, 2)}: roof top ${fixed(roofTop, 2)} + ${TRACK_RULES.tunnelRoofGap})`,
      );
    }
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
  // Desert Canyon Run's seeded cacti and boulders.
  const desert = data.scenery.desert;
  if (desert) {
    const layout = desertLayout(data, track, desert);
    const pieces = [
      ...layout.cacti.map((c) => ({ at: c.at, radius: CACTUS_RADIUS * c.scale, what: 'cactus' })),
      ...layout.boulders.map((b) => ({ at: b.at, radius: b.radius, what: 'boulder' })),
    ];
    for (const piece of pieces) {
      const margin =
        distanceToCenterline(track, piece.at) - TRACK_RULES.propClearance - piece.radius;
      if (margin < worst.margin) worst = { margin, what: piece.what };
    }
  }
  // Theme Park's trees and standing fans.
  const park = data.scenery.fairground;
  if (park) {
    const layout = fairgroundLayout(data, track, park);
    const pieces = [
      ...layout.trees.map((t) => ({
        at: t.at,
        radius: PROP_RADIUS[t.pine ? 'pine' : 'oak'] * t.scale,
        what: 'tree',
      })),
      ...layout.fans.map((f) => ({ at: f.at, radius: FAN_RADIUS, what: 'crowd' })),
    ];
    for (const piece of pieces) {
      const margin =
        distanceToCenterline(track, piece.at) - TRACK_RULES.propClearance - piece.radius;
      if (margin < worst.margin) worst = { margin, what: piece.what };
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
  const town = townBuildings(data);
  if (town.length > 0) {
    let closest = Infinity;
    for (const building of town) closest = Math.min(closest, footprintClearance(track, building));
    add(
      'Buildings',
      closest >= TRACK_RULES.propClearance,
      `closest ${fixed(closest, 2)} from the centerline (at least ${TRACK_RULES.propClearance})`,
    );
  }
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
