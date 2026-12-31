// Where the garage's labels and buttons go, worked out from where the 3D bench
// puts things on screen. Plain math on CSS pixels, so it can be tested without
// a browser: garage.ts measures the elements, asks here, and places them.

import type { SlotId } from '../../sim/parts';

/**
 * 'wide' for computers, 'tall' for phones and anything higher than it is wide,
 * 'side' for a phone held sideways, too short for the wide layout.
 */
export type WindowShape = 'wide' | 'tall' | 'side';

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Box extends Size {
  left: number;
  top: number;
}

/** The highest window that counts as a phone held sideways, px. */
const SIDE_MAX_HEIGHT = 500;
/** The window sizes the two camera shots were designed at, px. */
const DESIGNED: Record<'wide' | 'tall', Size> = {
  wide: { width: 1280, height: 668 },
  tall: { width: 390, height: 844 },
};
/** Space kept between a label and whatever it must not cover, px; less between a phone's labels. */
const LABEL_GAP = 8;
const ROW_GAP = 6;

/** From a part's spot to the middle of its label in a wide window, px at the designed size. */
const WIDE_LABEL_OFFSETS: Record<SlotId, Point> = {
  engine: { x: -184, y: -114 },
  tires: { x: -269, y: 11 },
  weight: { x: -69, y: -116 },
  gearbox: { x: 73, y: -216 },
  aero: { x: 180, y: -63 },
  suspension: { x: 205, y: -22 },
};

/** Labels that can meet at the back of the car, the upper one first. */
const STACKED: readonly (readonly [SlotId, SlotId])[] = [
  ['gearbox', 'aero'],
  ['aero', 'suspension'],
];

/** On a phone the labels stand in a row over the car and a row under it, left to right. */
const TALL_ROWS: { over: readonly SlotId[]; under: readonly SlotId[] } = {
  over: ['engine', 'weight', 'aero'],
  under: ['tires', 'gearbox', 'suspension'],
};
/** From the highest and lowest spot to those rows, px at the designed size. */
const TALL_ROW_GAP = 30;

/** The height of a paint pot over its spot, and of the strip its button covers, px at the designed size. */
const POT_BUTTONS: Record<'wide' | 'tall', Size & Point> = {
  wide: { width: 98, height: 104, x: -49, y: -46 },
  tall: { width: 60, height: 66, x: -30, y: -32 },
};
/** Free bench between the paint tools and the pots, px at the designed size. */
const TOOLS_OVER_POTS = 42;
/** Under the paint tools when they stand at the bottom of the window, px; less in a low one. */
const TOOLS_MARGIN = 24;
const SHORT_TOOLS_MARGIN = 10;
/** Phone windows lower than this, such as with a browser's bars showing, get lower controls, px. */
const SHORT_PHONE = 760;

/** From a shelf car's wheels up to the top of its button and down to its name tag, px at the designed size. */
const SHELF_BUTTONS = {
  wide: { width: 166, up: 65, down: 15 },
  tall: { width: 128, up: 47, down: 27 },
};

export function windowShape({ width, height }: Size): WindowShape {
  if (width < height) return 'tall';
  return height <= SIDE_MAX_HEIGHT ? 'side' : 'wide';
}

export const isShortPhone = (window: Size) =>
  windowShape(window) === 'tall' && window.height < SHORT_PHONE;

const shotFor = (shape: WindowShape) => (shape === 'tall' ? 'tall' : 'wide');

/** How big the bench is drawn, 1 at the designed window size. */
export function benchScale(shape: WindowShape, window: Size): number {
  const designed = DESIGNED[shotFor(shape)];
  return Math.min(window.width / designed.width, window.height / designed.height);
}

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(Math.max(low, high), value));

/**
 * Left edges for a row of items, each as near its wished-for middle as it can
 * be without touching its neighbours or leaving `left` to `right`. A row too
 * long for that sticks out as far on both sides.
 */
export function spreadRow(
  middles: readonly number[],
  widths: readonly number[],
  left: number,
  right: number,
  gap: number,
): number[] {
  const lefts = middles.map((middle, i) => middle - widths[i] / 2);
  const total = widths.reduce((sum, width) => sum + width + gap, -gap);
  const over = Math.max(0, total - (right - left)) / 2;
  let end = left - over;
  for (let i = 0; i < lefts.length; i++) {
    lefts[i] = Math.max(lefts[i], end);
    end = lefts[i] + widths[i] + gap;
  }
  let limit = right + over;
  for (let i = lefts.length - 1; i >= 0; i--) {
    lefts[i] = Math.min(lefts[i], limit - widths[i]);
    limit = lefts[i] - gap;
  }
  return lefts;
}

export interface LabelRoom {
  shape: WindowShape;
  window: Size;
  /** Where the parts are while the car stands still, facing front. */
  spots: Record<SlotId, Point>;
  labels: Record<SlotId, Size>;
  /** The free part of the window, inside the header, the drawer and the edges. */
  free: Box;
  /** The car card, which a label must not cover. */
  card: Box;
}

/** The top left corner of each part's label. */
export function placeLabels(room: LabelRoom): Record<SlotId, Point> {
  return room.shape === 'tall' ? tallLabels(room) : wideLabels(room);
}

function wideLabels({ shape, window, spots, labels, free, card }: LabelRoom) {
  const scale = benchScale(shape, window);
  const place = (slot: SlotId, level: SlotId = slot): Point => {
    const { width, height } = labels[slot];
    const offset = WIDE_LABEL_OFFSETS[slot];
    // Weight and gearbox stand side by side over the roof, whatever the car's shape.
    const middleY = spots[level].y + WIDE_LABEL_OFFSETS[level].y * scale;
    const y = clamp(middleY - height / 2, free.top, free.top + free.height - height);
    const besideCard = y < card.top + card.height + LABEL_GAP && y + height + LABEL_GAP > card.top;
    const left = besideCard ? Math.max(free.left, card.left + card.width + LABEL_GAP) : free.left;
    const x = clamp(
      spots[slot].x + offset.x * scale - width / 2,
      left,
      free.left + free.width - width,
    );
    return { x, y };
  };
  const placed: Record<SlotId, Point> = {
    engine: place('engine'),
    gearbox: place('gearbox', 'weight'),
    tires: place('tires'),
    suspension: place('suspension'),
    weight: place('weight'),
    aero: place('aero'),
  };
  // Pushed against the drawer of a phone held sideways, the ones at the back stack up.
  for (const [upper, lower] of STACKED) {
    const apart = Math.abs(placed[upper].x - placed[lower].x);
    if (apart >= Math.max(labels[upper].width, labels[lower].width) + LABEL_GAP) continue;
    const under = placed[upper].y + labels[upper].height + LABEL_GAP;
    placed[lower].y = Math.max(placed[lower].y, under);
  }
  return placed;
}

function tallLabels({ shape, window, spots, labels, free }: LabelRoom) {
  const gap = TALL_ROW_GAP * benchScale(shape, window);
  const ys = Object.values(spots).map((spot) => spot.y);
  const height = Math.max(...Object.values(labels).map((label) => label.height));
  const lowest = free.top + free.height - height;
  const over = clamp(Math.min(...ys) - gap - height, free.top, lowest);
  const under = clamp(Math.max(...ys) + gap, over + height + LABEL_GAP, lowest);
  const placed: Partial<Record<SlotId, Point>> = {};
  for (const [row, y] of [
    [TALL_ROWS.over, over],
    [TALL_ROWS.under, under],
  ] as const) {
    const lefts = spreadRow(
      row.map((slot) => spots[slot].x),
      row.map((slot) => labels[slot].width),
      free.left,
      free.left + free.width,
      ROW_GAP,
    );
    row.forEach((slot, i) => (placed[slot] = { x: lefts[i], y }));
  }
  return placed as Record<SlotId, Point>;
}

/** The buttons over the paint pots. */
export function potButtons(shape: WindowShape, window: Size, spots: readonly Point[]): Box[] {
  const scale = benchScale(shape, window);
  const button = POT_BUTTONS[shotFor(shape)];
  return spots.map(({ x, y }) => ({
    left: x + button.x * scale,
    top: y + button.y * scale,
    width: button.width * scale,
    height: button.height * scale,
  }));
}

/**
 * The top of the row with the paint tabs and the drive buttons: under the pots
 * where the bench leaves room for it, else just over them.
 */
export function paintToolsTop(
  shape: WindowShape,
  window: Size,
  pots: readonly Box[],
  toolsHeight: number,
): number {
  const potsEnd = Math.max(...pots.map((pot) => pot.top + pot.height));
  const margin = isShortPhone(window) ? SHORT_TOOLS_MARGIN : TOOLS_MARGIN;
  const under = window.height - margin - toolsHeight;
  if (shape === 'tall' || under >= potsEnd + LABEL_GAP) return under;
  const potsStart = Math.min(...pots.map((pot) => pot.top));
  return potsStart - TOOLS_OVER_POTS * benchScale(shape, window) - toolsHeight;
}

/** The buttons over the shelf cars: the car itself, then its name tag along the bottom. */
export function shelfButtons(
  shape: WindowShape,
  window: Size,
  spots: readonly Point[],
  tagHeight: number,
): Box[] {
  const scale = benchScale(shape, window);
  const button = SHELF_BUTTONS[shotFor(shape)];
  return spots.map(({ x, y }) => ({
    left: x - (button.width * scale) / 2,
    top: y - button.up * scale,
    width: button.width * scale,
    height: (button.up + button.down) * scale + tagHeight,
  }));
}
