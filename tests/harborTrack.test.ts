// Harbor Street Circuit against every validate-track rule, through the same
// functions the tool uses, plus its measured values (the section after the
// tunnel is smoother than in the handoff, so lengths and lap times are ours).

import { describe, expect, it } from 'vitest';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { buildLane } from '../src/sim/lane';
import { buildScenery, distanceToCenterline, PROP_RADIUS } from '../src/sim/scenery';
import { distanceToFootprint, footprintClearance } from '../src/sim/footprint';
import { onLand, townBuildings } from '../src/sim/town';
import { buildTrack } from '../src/sim/track';
import {
  BRIDGE_DECK_DEPTH,
  checkTrack,
  idealLapTime,
  steepestGradePct,
  tightestCornerRadius,
  TRACK_RULES,
} from '../src/sim/trackChecks';
import { harborStreetCircuit } from '../src/sim/tracks/harborStreetCircuit';

const data = harborStreetCircuit.data;
const track = buildTrack(harborStreetCircuit);
const scenery = buildScenery(data, track);

describe('Harbor Street Circuit track rules', () => {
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
      'Overpass over tunnel',
      'Self-clearance',
      'Start',
      'Props',
      'Buildings',
    ]);
    for (const r of results) expect(r.ok, `${r.name}: ${r.detail}`).toBe(true);
  });

  it('has two lanes of about 405 units', () => {
    for (const lane of track.lanes) expect(lane.length).toBeCloseTo(405.3, 0);
  });

  it('balances lap times flat and with slope', () => {
    const physics = getCar(DEMO_CAR_ID).physics;
    const flat = track.lanes.map((lane) => idealLapTime(lane, physics));
    expect(flat[0]).toBeCloseTo(29.44, 1);
    expect(flat[1]).toBeCloseTo(29.31, 1);
    for (const slope of [false, true]) {
      const [a, b] = track.lanes.map((lane) => idealLapTime(lane, physics, slope));
      expect(Math.abs(a - b) / Math.min(a, b)).toBeLessThan(0.01);
    }
  });

  it('has the tightest hairpin in the game and the handoff grades', () => {
    const radii = harborStreetCircuit.laneOffsets.map((offset) =>
      tightestCornerRadius(
        buildLane(track.centerline, track.normals, offset, { capCurvature: false }),
      ),
    );
    expect(radii[0]).toBeCloseTo(2.8, 1);
    expect(radii[1]).toBeCloseTo(3.2, 1);
    expect(tightestCornerRadius(track.centerLane)).toBeCloseTo(4.5, 1);
    const grades = track.lanes.map(steepestGradePct);
    expect(grades[0]).toBeCloseTo(15.1, 0);
    expect(grades[1]).toBeCloseTo(14.9, 0);
  });

  it('clears the tunnel roof with the overpass deck', () => {
    const crossing = track.crossing;
    expect(crossing).not.toBeNull();
    if (!crossing) return;
    const underside = track.elevation[crossing.upper] - BRIDGE_DECK_DEPTH;
    expect(underside).toBeCloseTo(2.24, 1);
    expect(underside).toBeGreaterThanOrEqual(2.15 + 0.05);
  });

  it('keeps every building behind the barrier line', () => {
    const buildings = townBuildings(data);
    expect(buildings).toHaveLength(18);
    const closest = Math.min(...buildings.map((b) => footprintClearance(track, b)));
    expect(closest).toBeCloseTo(3.52, 1);
    expect(closest).toBeGreaterThanOrEqual(TRACK_RULES.propClearance);
  });

  it('keeps palms, lamps, street furniture and cafés off the road, out of buildings and on land', () => {
    const buildings = townBuildings(data);
    const town = scenery.props.filter((p) =>
      ['palm', 'lamp', 'streetTree', 'cafe'].includes(p.kind),
    );
    expect(town.filter((p) => p.kind === 'palm')).toHaveLength(4);
    expect(town.filter((p) => p.kind === 'streetTree').length).toBeGreaterThan(5);
    for (const prop of town) {
      const radius = PROP_RADIUS[prop.kind];
      expect(distanceToCenterline(track, prop.at) - radius).toBeGreaterThan(
        TRACK_RULES.propClearance,
      );
      expect(onLand(data, prop.at)).toBe(true);
      for (const b of buildings) expect(distanceToFootprint(b, prop.at)).toBeGreaterThan(0);
    }
  });
});
