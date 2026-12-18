// Races from the start lights to the flag: the light sequence, jump starts,
// the lap limit, finishing order, clean laps and the gap to the rival. Also
// pins a three-lap race on Pinewood Park (update the snapshot only for an
// intended tuning or geometry change, and say why in the commit).

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { createRace, PLAYER_LANE, type Race, type RaceEvent } from '../src/sim/race';
import { gapToRival, playerPlace } from '../src/sim/standings';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import {
  JUMP_START_PENALTY,
  START_HOLD_MIN,
  START_HOLD_RANGE,
  START_LIGHT_COUNT,
  START_LIGHT_INTERVAL,
} from '../src/sim/tuning';

const demoCar = getCar(DEMO_CAR_ID);
const lightsRace = (seed: number, laps: number) =>
  createRace({
    seed,
    track: pinewoodPark,
    playerCar: demoCar,
    rivalCar: demoCar,
    start: 'lights',
    laps,
  });

/** Taps the throttle to arm the lights, releases, and waits for green. Returns the events. */
function toGreen(race: Race, jump = false): RaceEvent[] {
  const events: RaceEvent[] = [];
  events.push(...race.step({ playerThrottle: true }));
  for (let i = 0; i < 120 * 10 && !race.timing.started; i++) {
    const pressed = jump && race.lights?.reds === 1;
    events.push(...race.step({ playerThrottle: pressed }));
  }
  return events;
}

/** Drives the player with the AI logic until the race is over. */
function driveToFinish(race: Race, skill = 0.95): RaceEvent[] {
  const lane = race.track.lanes[PLAYER_LANE];
  const profile = buildSpeedProfile(lane, demoCar.physics);
  const events: RaceEvent[] = [];
  for (let i = 0; i < 120 * 60 * 3 && !race.over; i++) {
    events.push(
      ...race.step({ playerThrottle: aiWantsThrottle(race.player, lane, profile, skill) }),
    );
  }
  return events;
}

describe('start lights', () => {
  it('stay off until the first press is released, then show three reds and green', () => {
    const race = lightsRace(7, 5);
    for (let i = 0; i < 240; i++) race.step({ playerThrottle: false });
    expect(race.lights?.phase).toBe('grid');
    const events = toGreen(race);
    expect(events.filter((e) => e.type === 'startLight')).toEqual(
      Array.from({ length: START_LIGHT_COUNT }, (_, i) => ({ type: 'startLight', reds: i + 1 })),
    );
    expect(events.at(-1)).toEqual({ type: 'raceStart' });
    const greenAt = race.lights?.greenAt ?? 0;
    expect(greenAt).toBeGreaterThanOrEqual(
      START_LIGHT_COUNT * START_LIGHT_INTERVAL + START_HOLD_MIN,
    );
    expect(greenAt).toBeLessThan(
      START_LIGHT_COUNT * START_LIGHT_INTERVAL + START_HOLD_MIN + START_HOLD_RANGE,
    );
    // Nobody moved before green.
    expect(race.player.speed).toBe(0);
    expect(race.rival?.speed).toBe(0);
  });

  it('times green from the seed', () => {
    expect(lightsRace(1, 5).lights?.greenAt).toBe(lightsRace(1, 5).lights?.greenAt);
    expect(lightsRace(1, 5).lights?.greenAt).not.toBe(lightsRace(2, 5).lights?.greenAt);
  });

  it('penalizes throttle before green, once', () => {
    const race = lightsRace(7, 1);
    const events = toGreen(race, true);
    expect(events.filter((e) => e.type === 'jumpStart')).toEqual([
      { type: 'jumpStart', car: 'player', penalty: JUMP_START_PENALTY },
    ]);
    expect(race.standings.player.penalty).toBe(JUMP_START_PENALTY);
    expect(race.player.speed).toBe(0);
  });
});

describe('race to the flag', () => {
  it('finishes after the set laps, in order, with clean laps counted', () => {
    const race = lightsRace(3, 2);
    toGreen(race);
    const events = driveToFinish(race);
    const finishes = events.filter((e) => e.type === 'finish');
    expect(finishes.map((e) => e.car).sort()).toEqual(['player', 'rival']);
    const over = events.filter((e) => e.type === 'raceOver');
    expect(over).toHaveLength(1);
    const order = over[0].type === 'raceOver' ? over[0].order : [];
    const { player, rival } = race.standings;
    expect(order[0]).toBe((player.finishTime ?? 0) < (rival.finishTime ?? 0) ? 'player' : 'rival');
    expect(race.player.laps).toBeGreaterThanOrEqual(2);
    expect(player.cleanLaps).toBe(2);
    // The finish time is the race clock when the second lap closed.
    const laps = events.filter((e) => e.type === 'lapComplete' && e.car === 'player');
    const lapSum = laps
      .slice(0, 2)
      .reduce((t, e) => t + (e.type === 'lapComplete' ? e.lapTime : 0), 0);
    expect(player.finishTime).toBeCloseTo(lapSum, 9);
  });

  it('adds the jump-start penalty to the race time and the gap', () => {
    const clean = lightsRace(3, 1);
    toGreen(clean);
    driveToFinish(clean);
    const jumped = lightsRace(3, 1);
    toGreen(jumped, true);
    driveToFinish(jumped);
    expect(
      (jumped.standings.player.finishTime ?? 0) - (clean.standings.player.finishTime ?? 0),
    ).toBeCloseTo(JUMP_START_PENALTY, 9);
    expect((gapToRival(jumped.standings) ?? 0) - (gapToRival(clean.standings) ?? 0)).toBeCloseTo(
      JUMP_START_PENALTY,
      9,
    );
  });

  it('counts a lap with a deslot as not clean', () => {
    const race = lightsRace(3, 2);
    toGreen(race);
    const events = driveToFinish(race, 1.2);
    const deslots = events.filter((e) => e.type === 'deslot' && e.car === 'player').length;
    expect(deslots).toBeGreaterThan(0);
    expect(race.standings.player.cleanLaps).toBeLessThan(2);
  });

  it('pins a three-lap race on Pinewood Park', () => {
    const race = lightsRace(1234, 3);
    toGreen(race);
    const events = driveToFinish(race);
    const lapsOf = (car: string) =>
      events.flatMap((e) =>
        e.type === 'lapComplete' && e.car === car ? [Number(e.lapTime.toFixed(6))] : [],
      );
    const over = events.find((e) => e.type === 'raceOver');
    expect({
      greenAt: Number(race.lights?.greenAt.toFixed(6)),
      playerLaps: lapsOf('player').slice(0, 3),
      rivalLaps: lapsOf('rival').slice(0, 3),
      playerTime: Number(race.standings.player.finishTime?.toFixed(6)),
      rivalTime: Number(race.standings.rival.finishTime?.toFixed(6)),
      order: over?.type === 'raceOver' ? over.order : null,
    }).toMatchInlineSnapshot(`
      {
        "greenAt": 2.808501,
        "order": [
          "player",
          "rival",
        ],
        "playerLaps": [
          17.791667,
          17.283333,
          17.283333,
        ],
        "playerTime": 52.358333,
        "rivalLaps": [
          18.591667,
          17.866667,
          18.383333,
        ],
        "rivalTime": 54.841667,
      }
    `);
  });
});

describe('gap', () => {
  it('is null before the cars pass a split, then follows who is ahead', () => {
    const race = lightsRace(3, 1);
    expect(gapToRival(race.standings)).toBeNull();
    toGreen(race);
    driveToFinish(race);
    const gap = gapToRival(race.standings) ?? 0;
    const { player, rival } = race.standings;
    expect(gap).toBeCloseTo((player.finishTime ?? 0) - (rival.finishTime ?? 0), 1);
  });
});

describe('place', () => {
  it('is unknown before the first split, then matches the finishing order', () => {
    const race = lightsRace(3, 1);
    expect(playerPlace(race.standings)).toBeNull();
    toGreen(race);
    driveToFinish(race);
    const { player, rival } = race.standings;
    const expected = (player.finishTime ?? 0) <= (rival.finishTime ?? 0) ? 1 : 2;
    expect(playerPlace(race.standings)).toBe(expected);
  });
});
