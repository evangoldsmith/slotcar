// Ghost laps: recording a lap as a start state plus per-step throttle, and
// replaying it must reproduce the lap exactly, including standing starts and
// deslots. Also checks which best lap the test track shows as the ghost.

import { describe, expect, it } from 'vitest';
import { aiWantsThrottle, buildSpeedProfile } from '../src/sim/ai';
import type { CarState } from '../src/sim/car';
import { getCar } from '../src/sim/cars';
import { createGhostReplay, createLapRecorder, type GhostLap } from '../src/sim/ghost';
import { createLapRecords } from '../src/sim/lapRecords';
import { createRace, PLAYER_LANE } from '../src/sim/race';
import { provingGround } from '../src/sim/tracks/provingGround';

interface RecordedLap {
  lap: GhostLap;
  /** The player's state right after the step that completed the lap. */
  endState: CarState;
}

/** Drives `laps` laps on the Proving Ground with AI logic at `skill`, recording each lap. */
function recordLaps(carId: string, skill: number, laps: number): RecordedLap[] {
  const car = getCar(carId);
  const race = createRace({ seed: 5, track: provingGround, playerCar: car, rivalCar: null });
  const lane = race.track.lanes[PLAYER_LANE];
  const profile = buildSpeedProfile(lane, car.physics);
  const recorder = createLapRecorder();
  const recorded: RecordedLap[] = [];
  for (let i = 0; i < 120 * 120 && recorded.length < laps; i++) {
    const throttle = aiWantsThrottle(race.player, lane, profile, skill);
    const events = race.step({ playerThrottle: throttle });
    const lap = recorder.afterStep(throttle, race.player, events);
    if (lap) recorded.push({ lap, endState: structuredClone(race.player) });
  }
  return recorded;
}

function replay(lap: GhostLap) {
  const race = createRace({
    seed: 9,
    track: provingGround,
    playerCar: lap.start.definition,
    rivalCar: null,
  });
  const ghost = createGhostReplay(lap, race.track.lanes[PLAYER_LANE]);
  expect(ghost.active).toBe(false);
  ghost.restart();
  let steps = 0;
  while (steps < lap.throttle.length) {
    ghost.step();
    steps++;
  }
  return ghost;
}

describe('ghost laps', () => {
  it('replays standing-start and flying laps exactly', () => {
    const laps = recordLaps('m2', 0.97, 3);
    expect(laps).toHaveLength(3);
    for (const { lap, endState } of laps) {
      expect(lap.throttle.length).toBeGreaterThan(0);
      const ghost = replay(lap);
      expect(ghost.car.laps).toBe(lap.start.laps + 1);
      expect(ghost.car.distance).toBe(endState.distance);
      expect(ghost.car.speed).toBe(endState.speed);
      expect(ghost.car.position).toEqual(endState.position);
      ghost.step();
      expect(ghost.active).toBe(false);
    }
  });

  it('replays a lap with a deslot in it to the same finish', () => {
    const laps = recordLaps('911', 1.06, 2);
    const withCrash = laps.find(({ lap }) => {
      const ghost = createGhostReplay(
        lap,
        createRace({
          seed: 1,
          track: provingGround,
          playerCar: lap.start.definition,
          rivalCar: null,
        }).track.lanes[0],
      );
      ghost.restart();
      let tumbled = false;
      for (let i = 0; i < lap.throttle.length; i++) {
        ghost.step();
        tumbled ||= ghost.car.mode === 'tumbling';
      }
      return tumbled;
    });
    expect(withCrash).toBeDefined();
    const { lap, endState } = withCrash as RecordedLap;
    const ghost = replay(lap);
    expect(ghost.car.distance).toBe(endState.distance);
    expect(ghost.car.speed).toBe(endState.speed);
  });

  it('stores a recorded lap independently of the live car', () => {
    const [{ lap }] = recordLaps('civic-type-r', 0.95, 1);
    expect(lap.start.id).toBe('ghost');
    expect(lap.start.distance).toBeLessThan(1);
    expect(lap.start.definition.id).toBe('civic-type-r');
  });
});

describe('test track lap records', () => {
  const lap = (carId: string, lapTime: number): GhostLap => ({
    start: { ...recordLaps(carId, 0.9, 1)[0].lap.start },
    throttle: new Uint8Array(),
    lapTime,
  });

  it('keeps the best lap per car', () => {
    const records = createLapRecords();
    expect(records.submit(lap('m2', 9))).toBe(true);
    expect(records.submit(lap('m2', 9.5))).toBe(false);
    expect(records.submit(lap('m2', 8.5))).toBe(true);
    expect(records.best('m2')?.lapTime).toBe(8.5);
    expect(records.best('911')).toBeUndefined();
  });

  it("shows the previous car's best as the ghost, else the current car's own", () => {
    const records = createLapRecords();
    expect(records.ghostFor('911', 'm2')).toBeUndefined();
    records.submit(lap('911', 9.2));
    expect(records.ghostFor('911', 'm2')?.lapTime).toBe(9.2);
    records.submit(lap('m2', 8.4));
    expect(records.ghostFor('911', 'm2')?.lapTime).toBe(8.4);
    expect(records.ghostFor('911', null)?.lapTime).toBe(9.2);
  });
});
