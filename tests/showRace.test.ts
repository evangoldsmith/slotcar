// The show race behind the title and in the track pictures: always under way,
// always a pack, on every track.

import { describe, expect, it } from 'vitest';
import { createShowRace } from '../src/sim/showRace';
import { RACE_TRACKS } from '../src/sim/tracks';

describe('show race', () => {
  it.each(RACE_TRACKS.map((track) => [track.id, track] as const))(
    'on %s, four cars are racing from the start and stay together',
    (_, track) => {
      const { race, step } = createShowRace(track);
      expect(race.racers).toHaveLength(4);
      expect(race.lights.phase).toBe('green');
      let widest = 0;
      let offs = 0;
      for (let i = 0; i < 120 * 90; i++) {
        offs += step().filter((e) => e.type === 'deslot').length;
        const along = race.racers.map(
          ({ car }, lane) => car.laps + car.distance / race.track.lanes[lane].length,
        );
        const spread = (Math.max(...along) - Math.min(...along)) * race.track.lanes[0].length;
        widest = Math.max(widest, spread);
      }
      expect(race.over).toBe(false);
      expect(race.racers[0].car.laps).toBeGreaterThan(1);
      expect(offs).toBe(0);
      expect(widest).toBeLessThan(16);
    },
  );
});
