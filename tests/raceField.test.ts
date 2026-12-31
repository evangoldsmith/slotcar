// The HUD's place and gaps: who is just ahead and just behind, and by how much.

import { describe, expect, it } from 'vitest';
import type { GroupRacer } from '../src/sim/groupRace';
import { createStandings, type Standing } from '../src/sim/standings';
import { duelField, groupField } from '../src/ui/raceField';

const standing = (changes: Partial<Standing>): Standing => ({
  ...createStandings().player,
  ...changes,
});
const cars = ['You', 'Red', 'Blue', 'Pink'].map((name) => ({ name, color: '#fff' }));
/** Racers that reached the first split at these times. */
const racers = (splits: number[]) =>
  splits.map((time) => ({ standing: standing({ splits: [time] }) }) as GroupRacer);

describe('groupField', () => {
  it('gives the car ahead, then the car behind, seen from the player', () => {
    const field = groupField(racers([5.5, 5, 6, 7]), 0, cars);
    expect(field.place).toBe(2);
    expect(field.rivals.map((rival) => rival.name)).toEqual(['Red', 'Blue']);
    expect(field.rivals.map((rival) => rival.gap)).toEqual([-0.5, 0.5]);
  });

  it('gives one car to the leader and one to the last', () => {
    expect(groupField(racers([4, 5, 6, 7]), 0, cars).rivals.map((r) => r.name)).toEqual(['Red']);
    expect(groupField(racers([8, 5, 6, 7]), 0, cars).rivals.map((r) => r.name)).toEqual(['Pink']);
  });

  it('has no place before the first split', () => {
    const waiting = cars.map(() => ({ standing: standing({}) }) as GroupRacer);
    const field = groupField(waiting, 1, cars);
    expect(field.place).toBeNull();
    expect(field.rivals.map((rival) => rival.gap)).toEqual([null, null]);
  });
});

describe('duelField', () => {
  it('uses the final margin once both have finished', () => {
    const standings = { ...createStandings() };
    standings.player = standing({ finishTime: 60 });
    standings.rival = standing({ finishTime: 61.5 });
    expect(duelField(standings, cars[1]).rivals[0].gap).toBe(1.5);
  });
});
