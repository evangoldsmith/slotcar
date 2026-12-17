// Keeps the frame rate up by drawing fewer pixels when frames run slow. A
// laptop's Retina screen at full resolution is a lot of shading work; when the
// average frame takes too long the pixel ratio steps down (never below 1),
// and when frames are quick again for a while it steps back up.

/** Frames averaged before deciding, and the frame times that count as slow and as quick, seconds. */
const WINDOW_FRAMES = 90;
const SLOW_FRAME = 1 / 48;
const QUICK_FRAME = 1 / 57;
/** The pixel ratio changes by this much at a time, and never goes below this. */
const RATIO_STEP = 0.25;
const MIN_RATIO = 1;
/** After stepping down, wait this many quick windows before stepping back up. */
const QUICK_WINDOWS_TO_RAISE = 6;

export interface ResolutionGovernor {
  /** Records a frame's time (seconds) and returns a new pixel ratio when it should change. */
  frame(dt: number): number | null;
}

export function createResolutionGovernor(maxRatio: number): ResolutionGovernor {
  let ratio = maxRatio;
  let frames = 0;
  let total = 0;
  let quickWindows = 0;
  return {
    frame(dt) {
      frames++;
      total += dt;
      if (frames < WINDOW_FRAMES) return null;
      const average = total / frames;
      frames = 0;
      total = 0;
      if (average > SLOW_FRAME && ratio > MIN_RATIO) {
        ratio = Math.max(MIN_RATIO, ratio - RATIO_STEP);
        quickWindows = 0;
        return ratio;
      }
      quickWindows = average < QUICK_FRAME ? quickWindows + 1 : 0;
      if (quickWindows >= QUICK_WINDOWS_TO_RAISE && ratio < maxRatio) {
        ratio = Math.min(maxRatio, ratio + RATIO_STEP);
        quickWindows = 0;
        return ratio;
      }
      return null;
    },
  };
}
