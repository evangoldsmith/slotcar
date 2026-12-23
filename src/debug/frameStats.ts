// Frame-rate bookkeeping for the debug counter: keeps the last couple of
// seconds of frames and sums them up. Plain numbers, so it tests without a browser.

/** Frames kept: about two seconds at 60 a second. */
export const STATS_FRAMES = 120;
/** A frame that took this long or more missed its slot on a 60 Hz screen, ms. */
export const LATE_FRAME_MS = 25;

export interface FrameSummary {
  /** Frames per second over the window. */
  fps: number;
  /** Average and longest time from one frame to the next, ms. */
  averageMs: number;
  worstMs: number;
  /** Average time our own code took per frame, ms (the GPU's work is not in it). */
  workMs: number;
  /** Frames in the window that came late (see LATE_FRAME_MS). */
  late: number;
}

export interface FrameStats {
  /** Records a frame: the time since the one before it, and the time our code spent on it, ms. */
  add(intervalMs: number, workMs: number): void;
  /** Null until there is a frame. */
  summary(): FrameSummary | null;
  /** Times between the kept frames, oldest first, ms. */
  readonly intervals: readonly number[];
}

export function createFrameStats(): FrameStats {
  const intervals: number[] = [];
  const work: number[] = [];
  const average = (values: readonly number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  return {
    add(intervalMs, workMs) {
      intervals.push(intervalMs);
      work.push(workMs);
      if (intervals.length > STATS_FRAMES) {
        intervals.shift();
        work.shift();
      }
    },
    summary() {
      if (intervals.length === 0) return null;
      const averageMs = average(intervals);
      return {
        fps: 1000 / averageMs,
        averageMs,
        worstMs: Math.max(...intervals),
        workMs: average(work),
        late: intervals.filter((ms) => ms >= LATE_FRAME_MS).length,
      };
    },
    intervals,
  };
}
