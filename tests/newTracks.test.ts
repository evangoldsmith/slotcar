// The three tracks after Harbor: Desert Canyon Run, The Living Room and
// Theme Park. Each passes every validate-tracks check, keeps its pinned lap
// times and opens in a chain after Harbor. Desert's crests stay slotted at
// the rule's speed and its rock tunnel covers the road between its ends;
// Theme Park's fence stays open at the entrance and clear of the road.

import { describe, expect, it } from 'vitest';
import { tracksOpenedBy, unlockRuleFor } from '../src/progress/progression';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { distanceToCenterline } from '../src/sim/scenery';
import { fairgroundLayout } from '../src/sim/themes/fairgroundLayout';
import { buildTrack } from '../src/sim/track';
import { checkTrack, crestLiftSpeed, idealLapTime } from '../src/sim/trackChecks';
import { mapToWorld } from '../src/sim/trackData';
import { desertCanyonRun } from '../src/sim/tracks/desertCanyonRun';
import { RACE_TRACKS, RATING_TRACKS } from '../src/sim/tracks';
import { theLivingRoom } from '../src/sim/tracks/theLivingRoom';
import { themePark } from '../src/sim/tracks/themePark';
import { PACE } from '../src/sim/tuning';

const NEW_TRACKS = [desertCanyonRun, theLivingRoom, themePark];

describe('the new tracks', () => {
  it('pass every validate-tracks check', () => {
    for (const definition of NEW_TRACKS) {
      const failed = checkTrack(definition.data).filter((result) => !result.ok);
      expect(failed, definition.id).toEqual([]);
    }
  });

  it('keep their pinned ideal laps with the demo car', () => {
    const physics = getCar(DEMO_CAR_ID).physics;
    const laps = NEW_TRACKS.map((definition) =>
      buildTrack(definition).lanes.map((lane) => idealLapTime(lane, physics, true).toFixed(2)),
    );
    expect(laps).toEqual([
      ['22.36', '22.28'],
      ['23.38', '23.60'],
      ['33.54', '33.68'],
    ]);
  });

  it('race after Harbor, but leave the car ratings to the first three tracks', () => {
    expect(RACE_TRACKS.map((t) => t.id).slice(-3)).toEqual([
      'desert-canyon-run',
      'the-living-room',
      'theme-park',
    ]);
    expect(RATING_TRACKS.map((t) => t.id)).toEqual([
      'pinewood-park',
      'summit-hill-climb',
      'harbor-street-circuit',
    ]);
  });
});

describe('Desert Canyon Run', () => {
  const track = buildTrack(desertCanyonRun);

  it('has crests that lift a car only above the rule speed', () => {
    const rule = desertCanyonRun.data.rules.minCrestLiftSpeed ?? 0;
    expect(rule).toBeGreaterThan(30);
    // The rule is for cars at PACE 1.
    for (const lane of track.lanes)
      expect(crestLiftSpeed(lane)).toBeGreaterThanOrEqual(rule * PACE);
  });

  it('runs the rock tunnel over the road between its two ends', () => {
    const tunnel = desertCanyonRun.data.tunnel;
    expect(tunnel?.style).toBe('rock');
    const covered = track.inTunnel.filter(Boolean).length;
    expect(covered).toBeGreaterThan(0);
    expect(covered).toBeLessThan(track.inTunnel.length / 3);
  });
});

describe('Theme Park', () => {
  const track = buildTrack(themePark);
  const park = themePark.data.scenery.fairground;

  it('keeps the fence clear of the road and open at the entrance', () => {
    if (!park?.fence || !park.entrance) throw new Error('Theme Park needs a fence and an entrance');
    const { fence } = fairgroundLayout(themePark.data, track, park);
    expect(fence.length).toBeGreaterThan(40);
    for (const post of fence) {
      expect(distanceToCenterline(track, post.at)).toBeGreaterThan(themePark.data.width / 2 + 2.5);
    }
    const gate = mapToWorld(themePark.data, park.entrance.at);
    const nearest = Math.min(...fence.map((p) => Math.hypot(p.at.x - gate.x, p.at.z - gate.z)));
    expect(nearest).toBeGreaterThan(5);
  });

  it('allows the wider lane-length difference its long carousel loop needs', () => {
    expect(themePark.data.rules.laneLengthBalance).toBeCloseTo(0.06, 5);
  });
});

describe('the unlock chain', () => {
  it('opens each new track with a win at the one before it, on normal or hard', () => {
    expect(tracksOpenedBy('harbor-street-circuit', 'easy')).toEqual([]);
    expect(tracksOpenedBy('harbor-street-circuit', 'normal')).toEqual(['desert-canyon-run']);
    expect(tracksOpenedBy('desert-canyon-run', 'hard')).toEqual(['the-living-room']);
    expect(tracksOpenedBy('the-living-room', 'normal')).toEqual(['theme-park']);
    expect(tracksOpenedBy('theme-park', 'hard')).toEqual([]);
    expect(unlockRuleFor('theme-park')?.winOn).toBe('the-living-room');
  });
});
