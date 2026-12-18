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
              13.1417,
              12.4833,
              12.4833,
            ],
          },
          {
            "car": "MX-5",
            "deslots": 0,
            "laps": [
              13.1667,
              12.3,
              12.3083,
            ],
          },
          {
            "car": "M3",
            "deslots": 0,
            "laps": [
              12.2667,
              11.6583,
              11.6583,
            ],
          },
          {
            "car": "GT-R",
            "deslots": 0,
            "laps": [
              12.2833,
              11.7167,
              11.7083,
            ],
          },
          {
            "car": "911",
            "deslots": 0,
            "laps": [
              11.8833,
              11.3333,
              11.35,
            ],
          },
          {
            "car": "F40",
            "deslots": 0,
            "laps": [
              11.625,
              11.0917,
              11.075,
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

  it('punishes overdriving the 911 far more than the Civic', () => {
    expect(drive('civic-type-r', 1.1).deslots).toBe(0);
    expect(drive('911', 1.1).deslots).toBeGreaterThanOrEqual(2);
    expect(drive('911', 1.14).deslots).toBeGreaterThan(drive('civic-type-r', 1.14).deslots);
  });
});
