// The Proving Ground test track: size, corner mix, clearance between its
// parts, and that the three cars drive clearly differently on it. The lap
// times are pinned, so a change to cars or track shows up in review.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import { GARAGE_CARS } from '../src/sim/cars';
import { createRace, PLAYER_LANE } from '../src/sim/race';
import { buildTrack } from '../src/sim/track';
import { provingGround } from '../src/sim/tracks/provingGround';

const track = buildTrack(provingGround);

/** Three laps with AI logic at `skill`; returns lap times and deslots. */
function drive(carIndex: number, skill: number) {
  const car = GARAGE_CARS[carIndex];
  const race = createRace({ seed: 3, track: provingGround, playerCar: car, rivalCar: null });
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

describe('Proving Ground layout', () => {
  it('is about 150 units a lap', () => {
    expect(track.centerLane.length).toBeGreaterThan(140);
    expect(track.centerLane.length).toBeLessThan(155);
  });

  it('has a fast sweeper, a tight hairpin and an S-bend', () => {
    const k = track.centerLane.curvature;
    const radii = Array.from(k, (v) => 1 / Math.abs(v));
    // Tight hairpin: somewhere tighter than radius 8.
    expect(Math.min(...radii)).toBeLessThan(8);
    // Both turn directions appear (the S-bend's left turn; the rest turn right).
    expect(Array.from(k).some((v) => v > 1 / 10)).toBe(true);
    expect(Array.from(k).some((v) => v < -1 / 10)).toBe(true);
  });

  it('keeps separate parts of the track well apart', () => {
    const { points, cumulative, length, count } = track.centerLane;
    let closest = Infinity;
    for (let a = 0; a < count; a += 4) {
      for (let b = a + 4; b < count; b += 4) {
        const along = Math.abs(cumulative[a] - cumulative[b]);
        if (Math.min(along, length - along) < 14) continue;
        closest = Math.min(
          closest,
          Math.hypot(points[a].x - points[b].x, points[a].z - points[b].z),
        );
      }
    }
    // Track plus border is 6.8 wide, so parts need more than that between centerlines.
    expect(closest).toBeGreaterThan(9);
  });
});

describe('cars on the Proving Ground', () => {
  it('pins lap times for each car at the same driving skill', () => {
    expect([0, 1, 2].map((i) => drive(i, 0.97))).toMatchInlineSnapshot(`
      [
        {
          "car": "Civic",
          "deslots": 0,
          "laps": [
            8.8583,
            8.225,
            8.2167,
          ],
        },
        {
          "car": "M2",
          "deslots": 0,
          "laps": [
            9.125,
            8.5417,
            8.5417,
          ],
        },
        {
          "car": "911",
          "deslots": 0,
          "laps": [
            9.6417,
            9.15,
            9.1667,
          ],
        },
      ]
    `);
  });

  it('feel clearly different: lap times spread by more than 5% at the same skill', () => {
    const best = [0, 1, 2].map((i) => Math.min(...drive(i, 0.97).laps));
    expect(Math.max(...best) / Math.min(...best)).toBeGreaterThan(1.05);
  });

  it('punishes overdriving the 911 far more than the Civic', () => {
    expect(drive(0, 1.06).deslots).toBe(0);
    expect(drive(2, 1.06).deslots).toBeGreaterThanOrEqual(3);
  });
});
