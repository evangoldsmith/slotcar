// The game loop: a fixed-step simulation (SIM_STEP, 120 Hz) driven by an
// accumulator, and one render per animation frame. Long frames are capped so
// a background tab doesn't fast-forward the race when it comes back.

import { SIM_STEP } from './sim/tuning';

/** Longest frame time fed to the simulation, seconds. */
const MAX_FRAME_TIME = 0.05;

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
    const dt = Math.min(MAX_FRAME_TIME, (now - previous) / 1000);
    previous = now;
    pending += dt;
    while (pending >= SIM_STEP) {
      step();
      pending -= SIM_STEP;
    }
    frame(dt);
    requestAnimationFrame(onAnimationFrame);
  }
  requestAnimationFrame(onAnimationFrame);
}
