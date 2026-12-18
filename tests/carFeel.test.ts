// The three garage cars must drive clearly differently on the demo circuit,
// where test drives happen. The lap times are pinned, so a change to cars or
// track shows up in review.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import { GARAGE_CARS } from '../src/sim/cars';
import { createRace, PLAYER_LANE } from '../src/sim/race';
import { demoTrack } from '../src/sim/tracks/demoTrack';

/** Three laps with AI logic at `skill`; returns lap times and deslots. */
function drive(carIndex: number, skill: number) {
  const car = GARAGE_CARS[carIndex];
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
    expect([0, 1, 2].map((i) => drive(i, 0.97))).toMatchInlineSnapshot(`
      [
        {
          "car": "Civic",
          "deslots": 0,
          "laps": [
            12.575,
            11.8167,
            11.825,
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
          "car": "911",
          "deslots": 0,
          "laps": [
            11.9417,
            11.4333,
            11.4417,
          ],
        },
      ]
    `);
  });

  it('ranks the 911 fastest and the Civic slowest at the same skill, 3% or more apart', () => {
    const [civic, m3, porsche] = [0, 1, 2].map((i) => Math.min(...drive(i, 0.97).laps));
    expect(porsche).toBeLessThan(m3);
    expect(m3).toBeLessThan(civic);
    expect(civic / porsche).toBeGreaterThan(1.03);
  });

  it('punishes overdriving the 911 far more than the Civic', () => {
    expect(drive(0, 1.1).deslots).toBe(0);
    expect(drive(2, 1.1).deslots).toBeGreaterThanOrEqual(2);
    expect(drive(2, 1.14).deslots).toBeGreaterThan(drive(0, 1.14).deslots);
  });
});
