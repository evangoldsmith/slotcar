// Pinewood Park against every validate-track rule, through the same
// functions the tool uses, plus the measured values the handoff expects.

import { describe, expect, it } from 'vitest';
import { getCar, DEMO_CAR_ID } from '../src/sim/cars';
import { buildLane } from '../src/sim/lane';
import { buildTrack } from '../src/sim/track';
import {
  checkTrack,
  idealLapTime,
  selfClearance,
  tightestCornerRadius,
  TRACK_RULES,
} from '../src/sim/trackChecks';
import { mapToWorld } from '../src/sim/trackData';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';

const data = pinewoodPark.data;
const track = buildTrack(pinewoodPark);

describe('Pinewood Park track rules', () => {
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
      'Lake',
    ]);
    for (const r of results) expect(r.ok, `${r.name}: ${r.detail}`).toBe(true);
  });

  it('has two lanes of equal length, about 362 units', () => {
    const [a, b] = track.lanes;
    expect(a.length).toBeCloseTo(362, 0);
    expect(Math.abs(a.length - b.length) / a.length).toBeLessThan(TRACK_RULES.laneLengthBalance);
  });

  it('gives both lanes ideal lap times within 1% (16.13 s / 16.04 s)', () => {
    const physics = getCar(DEMO_CAR_ID).physics;
    const [a, b] = track.lanes.map((lane) => idealLapTime(lane, physics));
    expect(a).toBeCloseTo(16.13, 1);
    expect(b).toBeCloseTo(16.04, 1);
    expect(Math.abs(a - b) / Math.min(a, b)).toBeLessThan(TRACK_RULES.lapTimeBalance);
  });

  it('has no corner tighter than radius 7 in either lane (7.9 / 9.8)', () => {
    const radii = pinewoodPark.laneOffsets.map((offset) =>
      tightestCornerRadius(
        buildLane(track.centerline, track.normals, offset, { capCurvature: false }),
      ),
    );
    expect(radii[0]).toBeCloseTo(7.9, 1);
    expect(radii[1]).toBeCloseTo(9.8, 0);
  });

  it('keeps separate stretches of road at least width + 2 apart', () => {
    const crossing = data.crossover ? mapToWorld(data, data.crossover.at) : null;
    expect(selfClearance(track, crossing)).toBeGreaterThan(data.width + 2);
  });

  it('fails a track whose lanes would be unbalanced or too tight', () => {
    const tight = { ...data, map: { ...data.map, scale: 0.12 } };
    const failing = checkTrack(tight)
      .filter((r) => !r.ok)
      .map((r) => r.name);
    expect(failing).toContain('Tightest corner');
    const open = { ...data, path: 'M 100 100 L 600 100 L 600 600 L 100 600 Z' };
    expect(checkTrack(open).find((r) => r.name === 'Crossover')?.ok).toBe(false);
  });
});
