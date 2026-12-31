// Where the garage puts its labels and buttons, over the window sizes players
// have: nothing may leave the window, overlap or be too small to tap.

import { describe, expect, it } from 'vitest';
import type { SlotId } from '../src/sim/parts';
import {
  benchScale,
  paintToolsTop,
  placeLabels,
  potButtons,
  spreadRow,
  windowShape,
  type Box,
  type Point,
  type Size,
} from '../src/ui/garage/garageLayout';

/** The M3's part spots at the two sizes the bench was designed at, from the middle of the window. */
const WIDE_SPOTS: Record<SlotId, Point> = {
  engine: { x: -98, y: 2 },
  tires: { x: -31, y: 85 },
  weight: { x: 27, y: -74 },
  gearbox: { x: 65, y: 26 },
  aero: { x: 131, y: -65 },
  suspension: { x: 151, y: 36 },
};
const TALL_SPOTS: Record<SlotId, Point> = {
  engine: { x: -83, y: -37 },
  tires: { x: -26, y: 32 },
  weight: { x: 23, y: -103 },
  gearbox: { x: 55, y: -16 },
  aero: { x: 115, y: -96 },
  suspension: { x: 129, y: -8 },
};
const NAMED: Record<SlotId, number> = {
  engine: 124,
  tires: 112,
  weight: 128,
  gearbox: 140,
  aero: 110,
  suspension: 160,
};
const SLOTS = Object.keys(NAMED) as SlotId[];

const bySlot = <T>(value: (slot: SlotId) => T) =>
  Object.fromEntries(SLOTS.map((slot) => [slot, value(slot)])) as Record<SlotId, T>;

function labelBoxes(window: Size, free: Box, card: Box): Box[] {
  const shape = windowShape(window);
  const scale = benchScale(shape, window);
  const spots = shape === 'tall' ? TALL_SPOTS : WIDE_SPOTS;
  const iconsOnly = shape !== 'tall' && scale < 0.75;
  const labels = bySlot((slot) =>
    iconsOnly
      ? { width: 46, height: 46 }
      : shape === 'tall'
        ? { width: NAMED[slot] * 0.85, height: 48 }
        : { width: NAMED[slot], height: 52 },
  );
  const corners = placeLabels({
    shape,
    window,
    labels,
    free,
    card,
    spots: bySlot((slot) => ({
      x: window.width / 2 + spots[slot].x * scale,
      y: window.height / 2 + spots[slot].y * scale,
    })),
  });
  return SLOTS.map((slot) => ({ left: corners[slot].x, top: corners[slot].y, ...labels[slot] }));
}

const overlap = (a: Box, b: Box) =>
  a.left < b.left + b.width &&
  b.left < a.left + a.width &&
  a.top < b.top + b.height &&
  b.top < a.top + a.height;

describe('garage layout', () => {
  it('picks a layout by the shape of the window', () => {
    expect(windowShape({ width: 1280, height: 668 })).toBe('wide');
    expect(windowShape({ width: 390, height: 844 })).toBe('tall');
    expect(windowShape({ width: 844, height: 390 })).toBe('side');
  });

  it.each([
    // The window, the top and bottom of the free part, its right edge, and the car card.
    [1280, 668, 84, 486, 1270, { left: 24, top: 194, width: 244, height: 210 }],
    [1920, 1080, 84, 898, 1910, { left: 24, top: 290, width: 244, height: 210 }],
    [1024, 768, 84, 536, 1014, { left: 24, top: 280, width: 244, height: 210 }],
    [844, 390, 62, 380, 540, { left: 12, top: 122, width: 200, height: 104 }],
    [390, 844, 196, 528, 380, { left: 14, top: 80, width: 362, height: 106 }],
    [390, 664, 196, 434, 380, { left: 14, top: 80, width: 362, height: 106 }],
  ])('keeps the part labels apart and in the free space at %i × %i', (width, height, ...room) => {
    const [top, bottom, right, card] = room;
    const free = { left: 10, top, width: right - 10, height: bottom - top };
    const boxes = labelBoxes({ width, height }, free, card);
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(free.left);
      expect(box.left + box.width).toBeLessThanOrEqual(right);
      expect(box.top).toBeGreaterThanOrEqual(top);
      expect(box.top + box.height).toBeLessThanOrEqual(bottom);
      expect(overlap(box, card)).toBe(false);
      for (const other of boxes) if (other !== box) expect(overlap(box, other)).toBe(false);
    }
  });

  it('spreads a row without overlaps, close to where each item wants to be', () => {
    expect(spreadRow([50, 60, 300], [40, 40, 40], 0, 400, 10)).toEqual([30, 80, 280]);
    expect(spreadRow([380, 390], [40, 40], 0, 400, 10)).toEqual([310, 360]);
    // Too long for the space: it sticks out on both sides alike.
    expect(spreadRow([20, 50], [60, 60], 0, 110, 10)).toEqual([-10, 60]);
  });

  it('puts the paint tools under the pots where the bench leaves room, else over them', () => {
    const wide = { width: 1280, height: 668 };
    const pots = potButtons('wide', wide, [{ x: 640, y: 604 }]);
    expect(paintToolsTop('wide', wide, pots, 60) + 60).toBeLessThan(pots[0].top);
    const tablet = { width: 1024, height: 768 };
    const tabletPots = potButtons('wide', tablet, [{ x: 512, y: 600 }]);
    const top = paintToolsTop('wide', tablet, tabletPots, 60);
    expect(top).toBeGreaterThan(tabletPots[0].top + tabletPots[0].height);
    expect(top + 60).toBeLessThan(768);
  });

  it('keeps the pots big enough to tap on a phone with the browser bars showing', () => {
    const [pot] = potButtons('tall', { width: 390, height: 664 }, [{ x: 41, y: 466 }]);
    expect(Math.min(pot.width, pot.height)).toBeGreaterThanOrEqual(44);
  });
});
