// Race options added with M5: the player can take either lane (the rival
// takes the other), and a time trial runs solo on a single slot down the
// track's centreline, with medal targets from the track's JSON.

import { describe, expect, it } from 'vitest';
import { getCar, STARTER_CAR_ID } from '../src/sim/cars';
import { createRace } from '../src/sim/race';
import { RACE_TRACKS } from '../src/sim/tracks/index';
import { pinewoodPark } from '../src/sim/tracks/pinewoodPark';

const civic = getCar(STARTER_CAR_ID);

describe('lane choice', () => {
  it('puts the player in lane 1 and the rival in lane 0 when asked', () => {
    const race = createRace({
      seed: 3,
      track: pinewoodPark,
      playerCar: civic,
      rivalCar: civic,
      playerLane: 1,
    });
    expect(race.player.laneIndex).toBe(1);
    expect(race.rival?.laneIndex).toBe(0);
    race.step({ playerThrottle: true });
    for (let i = 0; i < 120 * 30; i++) race.step({ playerThrottle: false });
    // The AI rival drives its own lane, now lane 0.
    expect(race.rival?.laps).toBeGreaterThan(0);
  });

  it('refuses a lane the track does not have', () => {
    expect(() =>
      createRace({
        seed: 3,
        track: { ...pinewoodPark, laneOffsets: [0] },
        playerCar: civic,
        rivalCar: null,
        playerLane: 1,
      }),
    ).toThrow();
  });
});

describe('time trial', () => {
  it('runs solo on one centre slot as long as the centreline', () => {
    for (const track of RACE_TRACKS) {
      const race = createRace({
        seed: 1,
        track: { ...track, laneOffsets: [0] },
        playerCar: civic,
        rivalCar: null,
      });
      expect(race.track.lanes).toHaveLength(1);
      expect(race.track.lanes[0].length).toBeCloseTo(race.track.length, 6);
      expect(race.rival).toBeNull();
    }
  });

  it('has medal targets on every race track, gold the fastest', () => {
    for (const track of RACE_TRACKS) {
      const times = track.kind === 'path' ? track.data.timeTrial : null;
      expect(times, track.id).not.toBeNull();
      if (!times) continue;
      expect(times.gold).toBeLessThan(times.silver);
      expect(times.silver).toBeLessThan(times.bronze);
    }
  });
});
