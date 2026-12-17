// The game loop: a fixed-step simulation (SIM_STEP, 120 Hz) driven by an
// accumulator, and one render per animation frame, at most about 60 a second
// so a 120 Hz screen doesn't draw twice as often for nothing. Long frames are
// capped so a background tab doesn't fast-forward the race when it comes back.

import { SIM_STEP } from './sim/tuning';

/** Longest frame time fed to the simulation, seconds. */
const MAX_FRAME_TIME = 0.05;
/**
 * Animation frames sooner than this after the last drawn one are skipped, ms.
 * A little under 1/60 s, so a 60 Hz screen's timing jitter never drops a frame.
 */
const MIN_FRAME_INTERVAL = 1000 / 60 - 3;

export interface LoopCallbacks {
  /** Advance the simulation by exactly SIM_STEP. */
  step(): void;
  /** Draw a frame. `dt` is the real (capped) frame time, seconds. */
  frame(dt: number): void;
}

export function startLoop({ step, frame }: LoopCallbacks): void {
  let pending = 0;
  let previous = performance.now();

  function onAnimationFrame(now: number): void {
    requestAnimationFrame(onAnimationFrame);
    if (now - previous < MIN_FRAME_INTERVAL) return;
    const dt = Math.min(MAX_FRAME_TIME, (now - previous) / 1000);
    previous = now;
    pending += dt;
    while (pending >= SIM_STEP) {
      step();
      pending -= SIM_STEP;
    }
    frame(dt);
  }
  requestAnimationFrame(onAnimationFrame);
}
