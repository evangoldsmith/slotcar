// Local multiplayer in the sim: the rival lane driven by a second person.
// Either player arms the lights, each one can jump the start on their own,
// the second player's throttle moves only their car, and both are timed to
// the flag.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import { DEMO_CAR_ID, getCar } from '../src/sim/cars';
import { createRace, PLAYER_LANE, RIVAL_LANE, type Race, type RaceEvent } from '../src/sim/race';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';
import { JUMP_START_PENALTY } from '../src/sim/tuning';

const car = getCar(DEMO_CAR_ID);
const twoPlayerRace = (seed: number, laps = 2) =>
  createRace({
    seed,
    track: pinewoodPark,
    playerCar: car,
    rivalCar: car,
    start: 'lights',
    laps,
    rivalHuman: true,
  });

/** Steps until green with the given throttle per step, after player 2 taps to arm the lights. */
function toGreen(race: Race, during: (reds: number) => { p1: boolean; p2: boolean }): RaceEvent[] {
  const events = race.step({ playerThrottle: false, rivalThrottle: true });
  for (let i = 0; i < 120 * 10 && !race.timing.started; i++) {
    const { p1, p2 } = during(race.lights?.reds ?? 0);
    events.push(...race.step({ playerThrottle: p1, rivalThrottle: p2 }));
  }
  return events;
}

describe('two players', () => {
  it('lets either player arm the lights and penalizes each jump start separately', () => {
    const race = twoPlayerRace(5);
    const events = toGreen(race, (reds) => ({ p1: false, p2: reds === 2 }));
    expect(race.timing.started).toBe(true);
    expect(events.filter((e) => e.type === 'jumpStart')).toEqual([
      { type: 'jumpStart', car: 'rival', penalty: JUMP_START_PENALTY },
    ]);
    expect(race.standings.player.penalty).toBe(0);
    expect(race.rivalDriver).toBeNull();
  });

  it("moves only player 2's car on player 2's throttle", () => {
    const race = twoPlayerRace(5);
    toGreen(race, () => ({ p1: false, p2: false }));
    for (let i = 0; i < 240; i++) race.step({ playerThrottle: false, rivalThrottle: true });
    expect(race.rival?.speed).toBeGreaterThan(5);
    expect(race.player.speed).toBe(0);
  });

  it('times both players to the flag and drives the winner home', () => {
    const race = twoPlayerRace(9, 1);
    toGreen(race, () => ({ p1: false, p2: false }));
    const lanes = [race.track.lanes[PLAYER_LANE], race.track.lanes[RIVAL_LANE]];
    const profiles = lanes.map((lane) => buildSpeedProfile(lane, car.physics));
    const events: RaceEvent[] = [];
    for (let i = 0; i < 120 * 90 && !race.over; i++) {
      events.push(
        ...race.step({
          playerThrottle: aiWantsThrottle(race.player, lanes[0], profiles[0], 0.95),
          // Player 2 is a little slower, and lets go entirely after their finish.
          rivalThrottle:
            race.standings.rival.finishTime === null &&
            !!race.rival &&
            aiWantsThrottle(race.rival, lanes[1], profiles[1], 0.85),
        }),
      );
    }
    const over = events.find((e) => e.type === 'raceOver');
    expect(over).toEqual({ type: 'raceOver', order: ['player', 'rival'] });
    // Player 1 kept moving after the finish (cool-down) while player 2 raced on.
    expect(race.player.laps).toBeGreaterThanOrEqual(1);
    expect(race.player.speed).toBeGreaterThan(0);
  });

  it('is deterministic for the same inputs', () => {
    const run = () => {
      const race = twoPlayerRace(3);
      const log: RaceEvent[] = [];
      log.push(...toGreen(race, () => ({ p1: false, p2: false })));
      for (let i = 0; i < 120 * 20; i++) {
        log.push(...race.step({ playerThrottle: i % 90 < 60, rivalThrottle: i % 70 < 50 }));
      }
      return log;
    };
    expect(run()).toEqual(run());
  });
});
