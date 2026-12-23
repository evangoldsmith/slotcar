// The game loop: a fixed-step simulation (SIM_STEP, 120 Hz) driven by an
// accumulator, and one render per animation frame, except that a 120 Hz screen
// draws every other one. Each frame is told how far it falls between the last
// two steps, so motion can be drawn smoothly (render/carMotion.ts). Long frames are
// capped so a background tab doesn't fast-forward the race when it comes back.

import { SIM_STEP } from './sim/tuning';

/** Longest frame time fed to the simulation, seconds. */
const MAX_FRAME_TIME = 0.05;
/**
 * Animation frames sooner than this after the last drawn one are skipped, ms.
 * Between a 120 Hz screen's 8.3 ms, which it halves to 60 a second, and a 90 Hz
 * screen's 11.1 ms, which it leaves alone (halved, that would be only 45).
 */
const MIN_FRAME_INTERVAL = 9.7;

export interface LoopCallbacks {
  /** Advance the simulation by exactly SIM_STEP. */
  step(): void;
  /**
   * Draw a frame. `dt` is the real (capped) frame time, seconds. `stepShare` is
   * how far the frame falls from the step before the latest one (0) to the latest (1).
   */
  frame(dt: number, stepShare: number): void;
  /** How fast time runs in the simulation, 1 (default) for real time. */
  speed?(): number;
}

export function startLoop({ step, frame, speed = () => 1 }: LoopCallbacks): void {
  let pending = 0;
  let previous = performance.now();

  function onAnimationFrame(now: number): void {
    requestAnimationFrame(onAnimationFrame);
    if (now - previous < MIN_FRAME_INTERVAL) return;
    const dt = Math.min(MAX_FRAME_TIME, (now - previous) / 1000);
    previous = now;
    pending += dt * speed();
    while (pending >= SIM_STEP) {
      step();
      pending -= SIM_STEP;
    }
    frame(dt, pending / SIM_STEP);
  }
  requestAnimationFrame(onAnimationFrame);
}
