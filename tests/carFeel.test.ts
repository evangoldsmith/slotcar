// The garage cars must drive clearly differently on the demo circuit,
// where test drives happen. The lap times are pinned, so a change to cars or
// track shows up in review.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import { getCar } from '../src/sim/cars';
import { createRace, PLAYER_LANE } from '../src/sim/race';
import { demoTrack } from '../src/sim/tracks/demoTrack';

/** Three laps with AI logic at `skill`; returns lap times and deslots. */
function drive(carId: string, skill: number) {
  const car = getCar(carId);
  const race = createRace({ seed: 3, track: demoTrack, playerCar: car, rivalCar: null });
  const lane = race.track.lanes[PLAYER_LANE];
  const profile = buildSpeedProfile(lane, car.physics);
  const laps: number[] = [];
  let deslots = 0;
  for (let i = 0; i < 120 * 90 && laps.length < 3; i++) {
    for (const e of race.step({
      playerThrottle: aiWantsThrottle(race.player, lane, profile, skill),
    })) {
      if (e.type === 'lapComplete') laps.push(Number(e.lapTime.toFixed(4)));
      if (e.type === 'deslot') deslots++;
    }
  }
  return { car: car.shortName, laps, deslots };
}

describe('cars on the demo circuit', () => {
  it('pins lap times for each car at the same driving skill', () => {
    expect(['civic-type-r', 'mx5', 'm3', 'gtr', '911', 'f40'].map((id) => drive(id, 0.97)))
      .toMatchInlineSnapshot(`
        [
          {
            "car": "Civic",
            "deslots": 0,
            "laps": [
              16.5333,
              15.725,
              15.7417,
            ],
          },
          {
            "car": "MX-5",
            "deslots": 0,
            "laps": [
              16.5583,
              15.7167,
              15.7083,
            ],
          },
          {
            "car": "M3",
            "deslots": 0,
            "laps": [
              15.8167,
              15.075,
              15.075,
            ],
          },
          {
            "car": "GT-R",
            "deslots": 0,
            "laps": [
              15.6833,
              15.025,
              15.0167,
            ],
          },
          {
            "car": "911",
            "deslots": 0,
            "laps": [
              15.375,
              14.75,
              14.7583,
            ],
          },
          {
            "car": "F40",
            "deslots": 0,
            "laps": [
              15.2083,
              14.6167,
              14.6167,
            ],
          },
        ]
      `);
  });

  it('ranks the classes at the same skill: S beats A beats B, the F40 3% or more clear of B', () => {
    const best = (id: string) => Math.min(...drive(id, 0.97).laps);
    const [b, a, s] = [
      ['civic-type-r', 'mx5'],
      ['m3', 'gtr'],
      ['911', 'f40'],
    ].map((ids) => ids.map(best));
    expect(Math.max(...s)).toBeLessThan(Math.min(...a));
    expect(Math.max(...a)).toBeLessThan(Math.min(...b));
    expect(Math.max(...b) / best('f40')).toBeGreaterThan(1.03);
  });

  it('punishes overdriving the low-handling GT-R far more than the MX-5', () => {
    expect(drive('mx5', 1.1).deslots).toBe(0);
    expect(drive('gtr', 1.1).deslots).toBeGreaterThanOrEqual(1);
    expect(drive('gtr', 1.14).deslots).toBeGreaterThan(drive('mx5', 1.14).deslots);
  });
});
