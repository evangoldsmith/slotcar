// The debug tools' logic: frame-rate sums, and an autopilot that starts a race
// cleanly and stays on the track.

import { describe, expect, it } from 'vitest';
import { autopilotThrottle } from '../src/debug/autopilot';
import { createFrameStats, STATS_FRAMES } from '../src/debug/frameStats';
import { rivalLines } from '../src/debug/rivalOverlay';
import { createProgress } from '../src/progress/progress';
import { newSave } from '../src/save/saveData';
import { CAR_CLASSES } from '../src/sim/carClass';
import { getCar, STARTER_CAR_ID } from '../src/sim/cars';
import { CUPS } from '../src/sim/cup/cups';
import { createRace } from '../src/sim/race';
import { RACE_TRACKS } from '../src/sim/tracks';

const civic = getCar(STARTER_CAR_ID);

describe('frame stats', () => {
  it('sums up the frame rate, the worst frame and the late ones', () => {
    const stats = createFrameStats();
    expect(stats.summary()).toBeNull();
    for (const ms of [10, 10, 30, 30]) stats.add(ms, 4);
    const sum = stats.summary();
    expect(sum?.fps).toBeCloseTo(50);
    expect(sum?.worstMs).toBe(30);
    expect(sum?.workMs).toBe(4);
    expect(sum?.late).toBe(2);
  });

  it('forgets old frames', () => {
    const stats = createFrameStats();
    stats.add(500, 1);
    for (let i = 0; i < STATS_FRAMES; i++) stats.add(16, 1);
    expect(stats.summary()?.worstMs).toBe(16);
  });
});

describe('autopilot', () => {
  it.each(RACE_TRACKS.map((track) => [track.id, track] as const))(
    'starts and finishes a race on %s without a jump start or going off',
    (_, track) => {
      const race = createRace({
        seed: 11,
        track,
        playerCar: civic,
        rivalCar: civic,
        start: 'lights',
        laps: 1,
      });
      for (let i = 0; i < 120 * 120 && race.standings.player.finishTime === null; i++) {
        race.step({ playerThrottle: autopilotThrottle(race) });
      }
      expect(race.standings.player.finishTime).not.toBeNull();
      expect(race.standings.player.penalty).toBe(0);
      expect(race.timing.cars.player.deslots).toBe(0);
      expect(rivalLines(race)?.[0]).toContain('balanced');
    },
  );
});

describe('opening every cup level', () => {
  it('leaves no level locked', () => {
    const progress = createProgress(newSave(STARTER_CAR_ID, 0), () => {});
    progress.openAllCups();
    for (const cup of CUPS) {
      for (const { id } of CAR_CLASSES) expect(progress.isCupOpen(cup.id, id)).toBe(true);
    }
  });
});
