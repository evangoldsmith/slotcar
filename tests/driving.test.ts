// The driving values the debug panel can change: the game's own by default,
// taken on by cars already racing, and gone again once they are set back.

import { afterEach, describe, expect, it } from 'vitest';
import { DRIVING_KNOBS, drivingText, fromSlider, toSlider } from '../src/debug/drivingKnobs';
import { createCar, type CarState } from '../src/sim/car';
import { refreshPhysics, withCurrentPhysics } from '../src/sim/carStats';
import { getCar, STARTER_CAR_ID } from '../src/sim/cars';
import { driving, GAME_DRIVING, isCustomDriving, setDriving } from '../src/sim/driving';
import { settledSlip, steadyLoadLimit, stepCar, updateSlip } from '../src/sim/physics';
import { createRng } from '../src/sim/rng';
import { buildTrack, type TrackDefinition } from '../src/sim/track';
import { RACE_TRACKS } from '../src/sim/tracks';
import { demoTrack } from '../src/sim/tracks/demoTrack';
import { SIM_STEP } from '../src/sim/tuning';

const civic = getCar(STARTER_CAR_ID);
const knobs = DRIVING_KNOBS.flatMap((group) => group.knobs);

afterEach(() => setDriving({}));

/** Runs a car flat out from a standstill and counts how often it flies off, for `seconds`. */
function flatOutOffs(track: TrackDefinition, seconds: number): number {
  const lane = buildTrack(track).lanes[0];
  const car: CarState = createCar('player', withCurrentPhysics(civic), 0);
  const rng = createRng(1);
  let offs = 0;
  for (let t = 0; t < seconds; t += SIM_STEP) {
    offs += stepCar(car, lane, true, SIM_STEP, true, rng).filter((e) => e === 'deslot').length;
  }
  return offs;
}

describe('driving values', () => {
  it("are the game's own until something changes them", () => {
    expect(driving).toEqual(GAME_DRIVING);
    expect(isCustomDriving()).toBe(false);
    expect(withCurrentPhysics(civic)).toEqual(civic);
  });

  it('change a car already racing, and leave the shared car alone', () => {
    const copy = withCurrentPhysics(civic);
    const { grip } = civic.physics;
    setDriving({ gripScale: 0.5 });
    expect(isCustomDriving()).toBe(true);
    refreshPhysics(copy);
    expect(copy.physics.grip).toBeCloseTo(grip / 2);
    expect(civic.physics.grip).toBe(grip);
    setDriving({ gripScale: undefined });
    expect(isCustomDriving()).toBe(false);
  });

  it('let a slide level out, or grow without end once settling is off', () => {
    const slideAfter = (seconds: number) => {
      let slip = 0;
      for (let t = 0; t < seconds; t += SIM_STEP) slip = updateSlip(slip, 1.5, SIM_STEP);
      return slip;
    };
    expect(slideAfter(4)).toBeCloseTo(slideAfter(2), 3);
    expect(slideAfter(4)).toBeCloseTo(settledSlip(1.5), 3);
    setDriving({ slipSettleRate: 0 });
    expect(slideAfter(4)).toBeGreaterThan(slideAfter(2) * 1.9);
    expect(steadyLoadLimit(civic.physics)).toBe(1);
  });

  it('throw a car that never lifts off every track', () => {
    for (const track of [demoTrack, ...RACE_TRACKS]) {
      expect(flatOutOffs(track, 40), track.id).toBeGreaterThan(0);
    }
  });
});

describe('driving sliders', () => {
  it('cover every value once, with the game inside their range', () => {
    expect(knobs.map((knob) => knob.key).sort()).toEqual(Object.keys(GAME_DRIVING).sort());
    for (const { key, min, max } of knobs) {
      expect(toSlider(key, GAME_DRIVING[key])).toBe(1);
      expect(min).toBeLessThan(1);
      expect(max).toBeGreaterThan(1);
      // Dragged back to the middle, a slider means exactly the game's value.
      expect(fromSlider(key, toSlider(key, GAME_DRIVING[key]))).toBe(GAME_DRIVING[key]);
    }
  });

  it('copy only what changed, named as in tuning.ts', () => {
    expect(drivingText({})).toContain('Same as the game');
    const text = drivingText({ slideDrag: 70, gripScale: 0.9 });
    expect(text).toContain('SLIDE_DRAG = 70');
    expect(text).toContain('GRIP_BASE and GRIP_PER_POINT × 0.9');
    expect(text.split('\n')).toHaveLength(3);
  });
});
