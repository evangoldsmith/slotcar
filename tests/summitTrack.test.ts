// Summit Hill Climb against every validate-track rule, through the same
// functions the tool uses, plus the measured values from the handoff.

import { describe, expect, it } from 'vitest';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { buildLane } from '../src/sim/lane';
import { buildScenery } from '../src/sim/scenery';
import { buildTrack } from '../src/sim/track';
import {
  checkTrack,
  crestLiftSpeed,
  idealLapTime,
  steepestGradePct,
  tightestCornerRadius,
} from '../src/sim/trackChecks';
import { summitHillClimb } from '../src/sim/tracks/summitHillClimb';
import { PACE } from '../src/sim/tuning';

const data = summitHillClimb.data;
const track = buildTrack(summitHillClimb);

describe('Summit Hill Climb track rules', () => {
  it('passes every rule', () => {
    const results = checkTrack(data);
    expect(results.map((r) => r.name)).toEqual([
      'Path',
      'Lane length balance',
      'Lap time balance, flat',
      'Lap time balance, with slope',
      'Tightest corner',
      'Ribbon fold',
      'Grade',
      'Crest lift speed',
      'Crossover',
      'Bridge clearance',
      'Self-clearance',
      'Start',
      'Props',
    ]);
    for (const r of results) expect(r.ok, `${r.name}: ${r.detail}`).toBe(true);
  });

  it('has two lanes of about 642 units', () => {
    for (const lane of track.lanes) expect(lane.length).toBeCloseTo(642.1, 0);
  });

  it('balances lap times flat and with slope', () => {
    const physics = getCar(DEMO_CAR_ID).physics;
    for (const slope of [false, true]) {
      const [a, b] = track.lanes.map((lane) => idealLapTime(lane, physics, slope));
      expect(Math.abs(a - b) / Math.min(a, b)).toBeLessThan(0.01);
      expect(a).toBeGreaterThan(38);
      expect(a).toBeLessThan(42);
    }
  });

  it('matches the handoff radii, grades and crest lift speeds', () => {
    const radii = summitHillClimb.laneOffsets.map((offset) =>
      tightestCornerRadius(
        buildLane(track.centerline, track.normals, offset, { capCurvature: false }),
      ),
    );
    expect(radii[0]).toBeCloseTo(4.3, 1);
    expect(radii[1]).toBeCloseTo(5.1, 1);
    const grades = track.lanes.map(steepestGradePct);
    expect(grades[0]).toBeCloseTo(21.9, 0);
    expect(grades[1]).toBeCloseTo(19.5, 0);
    const lifts = track.lanes.map(crestLiftSpeed);
    expect(lifts[0]).toBeCloseTo(34.3 * PACE, 0);
    expect(lifts[1]).toBeCloseTo(31.7 * PACE, 0);
  });

  it('climbs about 19 units from the start to the summit', () => {
    expect(track.elevation[0]).toBeCloseTo(0, 1);
    expect(Math.max(...track.elevation)).toBeGreaterThan(18);
  });

  it('keeps the start off the bridge and the weather station clear of the road', () => {
    expect(track.bump[0]).toBeLessThan(0.3);
    const scenery = buildScenery(data, track);
    expect(scenery.props.some((p) => p.kind === 'weatherStation')).toBe(true);
  });
});
