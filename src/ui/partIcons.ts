// Sticker icons for the six part slots, as SVG markup for the garage: a
// drawing in ink on a colored tile (the tile is CSS, see garage.css). Drawn
// in a 48 x 48 box, matching the design canvas's icon sheet.

import type { SlotId } from '../sim/parts';

const INK = '#1d2433';
const CREAM = '#fffdf7';
const RED = '#ff5a4e';
const YELLOW = '#ffd23f';

const DRAWINGS: Record<SlotId, string> = {
  engine:
    `<path d="M9 19h5v-4h20v4h5v17H9z" fill="${CREAM}"/>` +
    '<path d="M18 10h12M24 10v5M9 24H5v8h4M39 24h4v8h-4"/>' +
    `<path d="M26 20l-7 9h5l-2 7 7-9h-5z" fill="${YELLOW}" stroke-width="2"/>`,
  gearbox:
    '<path d="M12 28v13M24 28v13M36 28v13M12 34.5h24M24 28V17"/>' +
    `<circle cx="24" cy="12" r="6.5" fill="${RED}"/>`,
  tires:
    '<circle cx="24" cy="24" r="18" fill="#3b4252"/>' +
    `<circle cx="24" cy="24" r="9.5" fill="${CREAM}"/>` +
    `<circle cx="24" cy="24" r="3.5" fill="${RED}" stroke-width="2"/>` +
    `<path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M36.7 11.3l-3.5 3.5M14.8 33.2l-3.5 3.5" stroke="${CREAM}"/>`,
  suspension:
    `<rect x="20" y="13" width="8" height="22" rx="2" fill="${RED}" stroke-width="2"/>` +
    '<path d="M13 8h22M13 40h22M24 8v5M24 35v5"/>' +
    '<path d="M15 14l18 3.5-18 3.5 18 3.5-18 3.5 18 3.5-18 3.5"/>',
  weight:
    '<circle cx="24" cy="13" r="5"/>' +
    `<path d="M13 19h22l6 21H7z" fill="${CREAM}"/>` +
    `<text x="24" y="35" font-size="10" font-weight="700" text-anchor="middle" fill="${INK}" stroke="none" font-family="Fredoka, sans-serif">KG</text>`,
  aero:
    `<path d="M5 14q17-9 38-3l-1 5q-17-3-36 2z" fill="${RED}"/>` +
    '<path d="M17 17v8M33 15v9M4 26q20-4 40 0"/>' +
    '<path d="M13 31v8M9.5 35.5l3.5 3.5 3.5-3.5M24 31v10M20.5 37.5l3.5 3.5 3.5-3.5M35 31v8M31.5 35.5l3.5 3.5 3.5-3.5"/>',
};

/** The slot's drawing as an SVG, to go inside a `.part-icon.<slot>` tile. */
export function slotIcon(slot: SlotId): string {
  return (
    `<svg viewBox="0 0 48 48" fill="none" stroke="${INK}" stroke-width="3" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DRAWINGS[slot]}</svg>`
  );
}
