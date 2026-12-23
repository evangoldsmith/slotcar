// Drawings and small pieces the cup screens share: each cup's emblem and
// backdrop, trophies, class letters, track and car pictures, race numbers,
// places, skill stars and driving styles.

import type { Personality } from '../../sim/ai';
import { MAX_STARS, type CupDefinition } from '../../sim/cup/cups';
import type { CupDriver } from '../../sim/cup/field';
import { findTrack } from '../../sim/tracks';
import carouselScene from '../images/cups/scene-carousel.svg';
import pineconeScene from '../images/cups/scene-pinecone.svg';
import { drawing, element } from '../menuKit';
import { trackPreview } from '../trackArt';

const RAY_COUNT = 16;

/** An element holding these pieces. */
export function box(className: string, ...children: (Node | string)[]): HTMLElement {
  const el = element('div', className);
  el.append(...children);
  return el;
}

const PINECONE = `<svg viewBox="0 0 48 48" stroke="#1d2433" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M24 4v6" fill="none"/><path d="M24 7c3-3 7-3 9-1-3 2-6 2-9 1z" fill="#4f9a5a"/><ellipse cx="24" cy="27" rx="13" ry="17" fill="#b0703a"/><path d="M12.5 20q5.75 5 11.5 0 5.75 5 11.5 0M11 28q6.5 5.5 13 0 6.5 5.5 13 0M13 36q5.5 4.5 11 0 5.5 4.5 11 0M18 13q3 3.5 6 0 3 3.5 6 0" fill="none"/></svg>`;

const CAROUSEL = `<svg viewBox="0 0 48 48" stroke="#1d2433" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M24 7V2l5 1.5-5 1.5" fill="#ffd23f"/><path d="M5 19L24 7l19 12z" fill="#ff5a4e"/><path d="M5 19q3.2 4 6.3 0 3.2 4 6.3 0 3.2 4 6.4 0 3.2 4 6.3 0 3.2 4 6.4 0 3.1 4 6.3 0" fill="#ffd23f"/><path d="M12 22v16M24 22v16M36 22v16" fill="none"/><rect x="8.5" y="27" width="7" height="5" rx="2" fill="#fffdf7"/><rect x="32.5" y="30" width="7" height="5" rx="2" fill="#fffdf7"/><rect x="4" y="38" width="40" height="5" rx="2" fill="#2ec4b6"/></svg>`;

const EMBLEMS: Record<string, string> = { pinecone: PINECONE, carousel: CAROUSEL };

/** The picture behind a cup's screens. */
const BACKDROPS: Record<string, string> = { pinecone: pineconeScene, carousel: carouselScene };
export const cupBackdrop = (cupId: string): string => BACKDROPS[cupId] ?? pineconeScene;

/** Light rays behind a poster's emblem or a driver's car. */
export function rays(): HTMLElement {
  const wedges = Array.from({ length: RAY_COUNT }, (_, i) => {
    const point = (angle: number) =>
      `${(200 + 500 * Math.cos(angle)).toFixed(0)} ${(170 + 500 * Math.sin(angle)).toFixed(0)}`;
    const angle = (i / RAY_COUNT) * Math.PI * 2;
    return `M200 170L${point(angle)} ${point(angle + Math.PI / RAY_COUNT)}Z`;
  }).join('');
  return drawing(
    'cup-rays',
    `<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#fff" d="${wedges}"/></svg>`,
  );
}

/** The cup's emblem in a white disc. */
export function cupEmblem(cupId: string): HTMLElement {
  return drawing('cup-emblem', EMBLEMS[cupId] ?? PINECONE);
}

/** Trophy colors for 1st, 2nd and 3rd overall. */
const TROPHY_FILLS = ['#f5b800', '#c3cad6', '#d98c4a'];

/** The trophy a place earned: gold, silver or bronze, or null below 3rd. */
export function placeTrophy(place: number): HTMLElement | null {
  const fill = TROPHY_FILLS[place - 1];
  return fill ? drawing('cup-trophy', trophy(fill)) : null;
}

/** A trophy drawing in this color. */
function trophy(fill: string): string {
  return `<svg viewBox="0 0 24 24" fill="${fill}" stroke="#1d2433" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5h10v5.5a5 5 0 0 1-10 0z"/><path d="M7 5.5H4a3 3 0 0 0 3.3 4.2M17 5.5h3a3 3 0 0 1-3.3 4.2M12 14v3.5" fill="none"/><rect x="8" y="17.5" width="8" height="3" rx=".8"/></svg>`;
}

/** The big gold cup for the champion, with the cup's emblem picked out on it. */
export function bigTrophy(cupId: string): string {
  const mark =
    cupId === 'carousel'
      ? '<path d="M19.5 15.5L24 11l4.5 4.5z" fill="#ff5a4e" stroke-width="1"/><path d="M21 16v4M27 16v4M24 16v4" stroke-width="1"/>'
      : '<ellipse cx="24" cy="15.5" rx="4.2" ry="5.6" fill="#b0703a"/><path d="M20.5 13.5q1.75 1.6 3.5 0 1.75 1.6 3.5 0M20.2 17q1.9 1.7 3.8 0 1.9 1.7 3.8 0" fill="none" stroke-width="1"/>';
  return `<svg viewBox="0 0 48 48" stroke="#1d2433" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M13 9H7a5 5 0 0 0 6.5 8.5M35 9h6a5 5 0 0 1-6.5 8.5" fill="none" stroke-width="2.4"/><path d="M12 5h24v10a12 12 0 0 1-24 0z" fill="#f5b800"/><path d="M15.5 8v6.5a8.5 8.5 0 0 0 4 7.2" fill="none" stroke="#fff3b0" stroke-width="2"/>${mark}<path d="M21 27h6l1 5h-8z" fill="#f5b800"/><rect x="15" y="32" width="18" height="6" rx="1.5" fill="#1d2433"/></svg>`;
}

const ICONS = {
  lock: '<rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
  up: '<path d="M12 20V5M5 11.5L12 4.5l7 7"/>',
  down: '<path d="M12 4v15M5 12.5l7 7 7-7"/>',
  previous: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
};

/** A small line icon in the text's color. */
export function icon(name: keyof typeof ICONS): HTMLElement {
  return drawing(
    'cup-icon',
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`,
  );
}

/** The class letter on its colored square. */
export function classLetter(classId: string): HTMLElement {
  const letter = element('span', `cup-class class-${classId.toLowerCase()}`, classId);
  letter.setAttribute('aria-label', `class ${classId}`);
  return letter;
}

/** Which cup and class this is: emblem, name and class letter. */
export function cupChip(cup: CupDefinition, classId: string): HTMLElement {
  return box('cup-chip', cupEmblem(cup.id), cup.name, classLetter(classId));
}

/** A track's picture. */
export function trackPicture(trackId: string, className = 'cup-thumb'): HTMLImageElement {
  const img = element('img', className);
  img.src = trackPreview(findTrack(trackId)) ?? '';
  img.alt = '';
  img.draggable = false;
  return img;
}

/** Shorter track names for the posters. */
const SHORT_TRACK_NAMES: Record<string, string> = {
  'pinewood-park': 'Pinewood',
  'summit-hill-climb': 'Summit',
  'harbor-street-circuit': 'Harbor',
  'desert-canyon-run': 'Desert',
  'the-living-room': 'Living Room',
};

/** The track's name, as the menus show it. */
export const trackName = (trackId: string) => findTrack(trackId).name;
export const shortTrackName = (trackId: string) => SHORT_TRACK_NAMES[trackId] ?? trackName(trackId);

/** The last word of the driver's name, where the whole one doesn't fit. */
export const surname = (driver: CupDriver) => driver.name.split(' ').pop() ?? driver.name;

/** A car's picture (see render/carPortrait.ts). */
export function carPicture(url: string, className: string, name = ''): HTMLImageElement {
  const img = element('img', className);
  img.src = url;
  img.alt = name;
  img.draggable = false;
  return img;
}

/** The driver's race number on their paint, dark on light paints. */
export function numberChip(driver: CupDriver): HTMLElement {
  const { body, number } = driver.paint;
  const chip = element('span', 'cup-number', `#${number}`);
  chip.style.background = body;
  chip.style.color = isLight(body) ? '#1d2433' : '#fffdf7';
  return chip;
}

/** True when dark text reads better than white on this color. */
function isLight(color: string): boolean {
  const [red, green, blue] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 140;
}

/** A finishing place in a medal-colored disc. */
export function placeDisc(place: number): HTMLElement {
  return element('span', `cup-place place-${place}`, String(place));
}

/** Skill as filled and empty stars, read out as "Skill 3 of 5". */
export function stars(count: number): HTMLElement {
  const row = element('span', 'cup-stars', '★'.repeat(count) + '☆'.repeat(MAX_STARS - count));
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `Skill ${count} of ${MAX_STARS}`);
  return row;
}

const PERSONALITY_LABELS: Record<Personality, string> = {
  steady: 'Steady',
  balanced: 'Balanced',
  aggressive: 'Aggressive',
};
const PERSONALITY_HINTS: Record<Personality, string> = {
  steady: 'Careful in the corners and never comes off',
  balanced: 'Quick and tidy',
  aggressive: 'Fastest through the corners, but can fly off',
};

/** A small tag saying how a rival drives. */
export function personalityTag(personality: Personality): HTMLElement {
  const tag = element('span', `cup-style ${personality}`, PERSONALITY_LABELS[personality]);
  tag.title = PERSONALITY_HINTS[personality];
  return tag;
}
