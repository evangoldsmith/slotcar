// Race-level tests: determinism and the pinned lap times. The player is driven
// by the rival's AI logic at a fixed skill, so the test needs no hand-written
// input timings. If tuning or geometry changes on purpose, update the inline
// snapshot and say why in the commit.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { createRace, PLAYER_LANE, type RaceEvent } from '../src/sim/race';
import type { TrackDefinition } from '../src/sim/track';
import { demoTrack } from '../src/sim/tracks/demoTrack';
import { harborStreetCircuit } from '../src/sim/tracks/harborStreetCircuit';
import { summitHillClimb } from '../src/sim/tracks/summitHillClimb';

/** The M0 setup: the demo car in both lanes of the demo circuit. */
const demoCar = getCar(DEMO_CAR_ID);
const demoRace = (seed: number, track: TrackDefinition = demoTrack) =>
  createRace({ seed, track, playerCar: demoCar, rivalCar: demoCar });

/** Skill for the scripted player: aims for this share of its lane's AI speed profile. */
const SCRIPTED_PLAYER_SKILL = 0.95;

interface RunResult {
  playerLaps: number[];
  rivalLaps: number[];
  playerDeslots: number;
  rivalDeslots: number;
  events: RaceEvent[];
}

/** Runs a race until the player completes `laps` laps. */
function runScriptedRace(
  seed: number,
  laps: number,
  playerSkill = SCRIPTED_PLAYER_SKILL,
  track: TrackDefinition = demoTrack,
): RunResult {
  const race = demoRace(seed, track);
  const lane = race.track.lanes[PLAYER_LANE];
  const profile = buildSpeedProfile(lane, demoCar.physics);
  const result: RunResult = {
    playerLaps: [],
    rivalLaps: [],
    playerDeslots: 0,
    rivalDeslots: 0,
    events: [],
  };
  for (let i = 0; i < 120 * 60 * 5 && result.playerLaps.length < laps; i++) {
    const playerThrottle = aiWantsThrottle(race.player, lane, profile, playerSkill);
    for (const e of race.step({ playerThrottle })) {
      result.events.push(e);
      if (e.type === 'lapComplete')
        (e.car === 'player' ? result.playerLaps : result.rivalLaps).push(e.lapTime);
      if (e.type === 'deslot' && e.car === 'player') result.playerDeslots++;
      if (e.type === 'deslot' && e.car === 'rival') result.rivalDeslots++;
    }
  }
  return result;
}

const round = (times: number[]) => times.map((t) => Number(t.toFixed(6)));

describe('race determinism', () => {
  it('gives identical results for the same seed and inputs', () => {
    const a = runScriptedRace(1234, 3);
    const b = runScriptedRace(1234, 3);
    expect(a.playerLaps).toEqual(b.playerLaps);
    expect(a.rivalLaps).toEqual(b.rivalLaps);
    expect(a.events).toEqual(b.events);
  });

  it('pins three laps of lap times', () => {
    const { playerLaps, rivalLaps, playerDeslots, rivalDeslots } = runScriptedRace(1234, 3);
    expect({
      playerLaps: round(playerLaps),
      rivalLaps: round(rivalLaps),
      playerDeslots,
      rivalDeslots,
    }).toMatchInlineSnapshot(`
      {
        "playerDeslots": 0,
        "playerLaps": [
          15.991667,
          14.566667,
          14.558333,
        ],
        "rivalDeslots": 0,
        "rivalLaps": [
          16.875,
          15.616667,
        ],
      }
    `);
  });

  it('changes only the random parts with a different seed', () => {
    const a = runScriptedRace(1, 4);
    const b = runScriptedRace(2, 4);
    // The player's laps don't depend on any random choice.
    expect(a.playerLaps).toEqual(b.playerLaps);
    // The rival's first lap is at its fixed starting skill; later laps use re-rolled skills.
    expect(a.rivalLaps[0]).toBe(b.rivalLaps[0]);
    expect(a.rivalLaps.slice(1)).not.toEqual(b.rivalLaps.slice(1));
  });

  it('keeps player lap times independent of crash spin when the player deslots', () => {
    const a = runScriptedRace(1, 3, 1.15);
    const b = runScriptedRace(2, 3, 1.15);
    expect(a.playerDeslots).toBeGreaterThan(0);
    expect(a.playerLaps).toEqual(b.playerLaps);
    const firstDeslotSpin = (seed: number) => {
      const race = demoRace(seed);
      const lane = race.track.lanes[PLAYER_LANE];
      const profile = buildSpeedProfile(lane, demoCar.physics);
      for (let i = 0; i < 120 * 60; i++) {
        race.step({ playerThrottle: aiWantsThrottle(race.player, lane, profile, 1.15) });
        if (race.player.mode === 'tumbling') return { ...race.player.spin };
      }
      return null;
    };
    expect(firstDeslotSpin(1)).not.toEqual(firstDeslotSpin(2));
  });
});

describe('race flow', () => {
  it('waits on the grid until the first throttle press, then starts the clock', () => {
    const race = demoRace(1);
    for (let i = 0; i < 120; i++) expect(race.step({ playerThrottle: false })).toEqual([]);
    expect(race.timing.started).toBe(false);
    expect(race.timing.clock).toBe(0);
    expect(race.rival?.speed).toBe(0);

    expect(race.step({ playerThrottle: true })).toEqual([{ type: 'raceStart' }]);
    expect(race.timing.started).toBe(true);
    // At first the ramped throttle is too low to beat motor braking, as in the demo.
    for (let i = 0; i < 60; i++) race.step({ playerThrottle: true });
    expect(race.timing.clock).toBeCloseTo(61 / 120, 12);
    expect(race.player.speed).toBeGreaterThan(0);
    expect(race.rival?.speed).toBeGreaterThan(0);
  });

  it('reports a new best only when a lap beats the previous best', () => {
    const { events } = runScriptedRace(1234, 3);
    const laps = events.filter((e) => e.type === 'lapComplete' && e.car === 'player');
    const bests = events.filter((e) => e.type === 'newBest' && e.car === 'player');
    expect(laps).toHaveLength(3);
    expect(bests.length).toBeGreaterThanOrEqual(1);
    expect(bests[0]).toMatchObject({ lap: 1 });
  });
});

describe('Summit Hill Climb race', () => {
  it('pins three laps of lap times over the mountain', () => {
    const { playerLaps, rivalLaps, playerDeslots, rivalDeslots } = runScriptedRace(
      1234,
      3,
      SCRIPTED_PLAYER_SKILL,
      summitHillClimb,
    );
    expect({
      playerLaps: round(playerLaps),
      rivalLaps: round(rivalLaps),
      playerDeslots,
      rivalDeslots,
    }).toMatchInlineSnapshot(`
      {
        "playerDeslots": 0,
        "playerLaps": [
          43.591667,
          41.958333,
          41.925,
        ],
        "rivalDeslots": 0,
        "rivalLaps": [
          45.341667,
          43.241667,
        ],
      }
    `);
  });
});

describe('Harbor Street Circuit race', () => {
  it('pins three laps of lap times through the town', () => {
    const { playerLaps, rivalLaps, playerDeslots, rivalDeslots } = runScriptedRace(
      1234,
      3,
      SCRIPTED_PLAYER_SKILL,
      harborStreetCircuit,
    );
    expect({
      playerLaps: round(playerLaps),
      rivalLaps: round(rivalLaps),
      playerDeslots,
      rivalDeslots,
    }).toMatchInlineSnapshot(`
      {
        "playerDeslots": 0,
        "playerLaps": [
          31.375,
          30.083333,
          30.133333,
        ],
        "rivalDeslots": 0,
        "rivalLaps": [
          32.366667,
          30.933333,
        ],
      }
    `);
  });
});
