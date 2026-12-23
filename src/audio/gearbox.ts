// A pretend gearbox for the engine sound. The cars are slot cars with one
// speed, but a real car's revs climb, drop at each shift and climb again, so
// the sound picks a gear from road speed the way a driver would. Pure logic,
// so it can be tested without audio.

import { PACE } from '../sim/tuning';
import type { EnginePreset } from './engines';

/** Shift up when the revs pass this share of the redline (on throttle only). */
const UPSHIFT_SHARE = 0.94;
/**
 * Shift down when the next gear down would be below this share of the
 * redline. Lower holds the gear through corners and so shifts less often.
 */
const DOWNSHIFT_SHARE = 0.5;
/** The throttle must be past this to shift up, 0 to 1. */
const UPSHIFT_THROTTLE = 0.5;
/** Time the drive is cut while changing up / down, seconds. */
const UPSHIFT_SECONDS = 0.12;
const DOWNSHIFT_SECONDS = 0.09;
/** Pulling away, the clutch slips and the engine revs above road speed: share of the redline at full throttle. */
const LAUNCH_REV_SHARE = 0.3;
/** The clutch is fully engaged above this speed, units/s. */
const CLUTCH_ENGAGED_SPEED = 6;

export interface GearboxReading {
  /** Engine speed, revs per minute. */
  rpm: number;
  /** 0 is first gear. */
  gear: number;
  /** True while a gear change cuts the drive. */
  shifting: boolean;
}

export interface Gearbox {
  /** Advances to this moment (seconds, any steady clock) and returns the engine state. */
  step(speed: number, throttle: number, time: number): GearboxReading;
}

export function createGearbox(engine: EnginePreset): Gearbox {
  // The presets' gear speeds are for cars at PACE 1.
  const tops = engine.gearTopSpeeds.map((top) => top * PACE);
  const rpmInGear = (speed: number, gear: number) => (speed / tops[gear]) * engine.redlineRpm;
  let gear = 0;
  let shiftingUntil = -Infinity;

  return {
    step(speed, throttle, time) {
      const canShiftUp = throttle > UPSHIFT_THROTTLE && gear < tops.length - 1;
      if (canShiftUp && rpmInGear(speed, gear) > engine.redlineRpm * UPSHIFT_SHARE) {
        gear++;
        shiftingUntil = time + UPSHIFT_SECONDS;
      } else if (gear > 0 && rpmInGear(speed, gear - 1) < engine.redlineRpm * DOWNSHIFT_SHARE) {
        gear--;
        shiftingUntil = time + DOWNSHIFT_SECONDS;
      }
      const clutchSlip = Math.max(0, 1 - speed / CLUTCH_ENGAGED_SPEED);
      const launchRpm =
        engine.idleRpm + throttle * clutchSlip * engine.redlineRpm * LAUNCH_REV_SHARE;
      const rpm = Math.min(engine.redlineRpm, Math.max(launchRpm, rpmInGear(speed, gear)));
      return { rpm, gear, shifting: time < shiftingUntil };
    },
  };
}
