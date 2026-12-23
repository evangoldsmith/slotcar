// The frame-rate counter: frames per second, frame times, what is being drawn
// and at what resolution, over a graph of the last two seconds. It only
// measures while it is shown.

import type * as THREE from 'three';
import { element } from '../ui/menuKit';
import { createFrameStats, LATE_FRAME_MS, STATS_FRAMES } from './frameStats';

const GRAPH_WIDTH = STATS_FRAMES;
const GRAPH_HEIGHT = 36;
/** Frame time at the top of the graph, ms. */
const GRAPH_TOP_MS = 50;
/** Frame time of a 60 Hz screen, drawn as a line across the graph, ms. */
const TARGET_MS = 1000 / 60;
/** How often the numbers change, ms, so they can be read. */
const TEXT_EVERY_MS = 500;
/** A longer gap is a pause (a hidden tab), not a frame, ms. */
const PAUSE_MS = 1000;
const OK_COLOR = '#58c26a';
const LATE_COLOR = '#ff5a4e';
const LINE_COLOR = 'rgba(255,255,255,0.45)';

export interface StatsOverlay {
  setShown(shown: boolean): void;
  /** Call around everything a frame does. */
  frameStart(now: number): void;
  frameEnd(now: number): void;
}

export function createStatsOverlay(renderer: THREE.WebGLRenderer, mode: string): StatsOverlay {
  const root = element('div', 'debug-stats');
  const fps = element('b', 'debug-fps', '–');
  const details = element('div', 'debug-details');
  const graph = element('canvas', 'debug-graph');
  graph.width = GRAPH_WIDTH;
  graph.height = GRAPH_HEIGHT;
  root.append(fps, graph, details);

  let stats = createFrameStats();
  let shown = false;
  let started: number | null = null;
  let previous: number | null = null;
  let textAt = 0;

  function drawGraph(): void {
    const context = graph.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, GRAPH_WIDTH, GRAPH_HEIGHT);
    stats.intervals.forEach((ms, i) => {
      const height = Math.min(1, ms / GRAPH_TOP_MS) * GRAPH_HEIGHT;
      context.fillStyle = ms >= LATE_FRAME_MS ? LATE_COLOR : OK_COLOR;
      context.fillRect(i, GRAPH_HEIGHT - height, 1, height);
    });
    context.fillStyle = LINE_COLOR;
    context.fillRect(0, GRAPH_HEIGHT * (1 - TARGET_MS / GRAPH_TOP_MS), GRAPH_WIDTH, 1);
  }

  function writeText(): void {
    const sum = stats.summary();
    if (!sum) return;
    const { calls, triangles } = renderer.info.render;
    const { width, height } = renderer.domElement;
    fps.textContent = `${Math.round(sum.fps)} fps`;
    details.textContent = [
      `frame ${sum.averageMs.toFixed(1)} ms, worst ${sum.worstMs.toFixed(0)}`,
      `code ${sum.workMs.toFixed(1)} ms, late ${sum.late}/${stats.intervals.length}`,
      `${calls} draws, ${Math.round(triangles / 1000)}k triangles`,
      `${width}×${height} (${renderer.getPixelRatio()}×)`,
      mode,
    ].join('\n');
  }

  return {
    setShown(next) {
      shown = next;
      // Only in the page while shown, so a player's page never holds it.
      if (shown) document.body.append(root);
      else root.remove();
      stats = createFrameStats();
      previous = null;
      textAt = 0;
      // Counted by hand while shown, so the shadow pass and both halves of a split screen are in it.
      renderer.info.autoReset = !shown;
    },
    frameStart(now) {
      if (!shown) return;
      started = now;
      renderer.info.reset();
    },
    frameEnd(now) {
      if (!shown || started === null) return;
      if (previous !== null && started - previous < PAUSE_MS) {
        stats.add(started - previous, now - started);
        drawGraph();
        if (now - textAt > TEXT_EVERY_MS) {
          textAt = now;
          writeText();
        }
      }
      previous = started;
      started = null;
    },
  };
}
