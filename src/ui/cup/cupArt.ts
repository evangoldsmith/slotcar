// Drawings and small pieces the cup screens share: each cup's emblem, the
// trophy, a track thumbnail with its round label, a rival's car chip
// (paint colour and race number), skill stars and a driver's label.

import type { Personality } from '../../sim/ai';
import type { CupDriver } from '../../sim/cup/field';
import { MAX_STARS } from '../../sim/cup/cups';
import { findTrack } from '../../sim/tracks';
import { drawing, element } from '../menuKit';
import { trackPreview } from '../trackArt';

const PINECONE = `<svg viewBox="0 0 48 48" stroke="#1d2433" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M24 4v6" fill="none"/><path d="M24 7c3-3 7-3 9-1-3 2-6 2-9 1z" fill="#4f9a5a"/><ellipse cx="24" cy="27" rx="13" ry="17" fill="#b0703a"/><path d="M12.5 20q5.75 5 11.5 0 5.75 5 11.5 0M11 28q6.5 5.5 13 0 6.5 5.5 13 0M13 36q5.5 4.5 11 0 5.5 4.5 11 0M18 13q3 3.5 6 0 3 3.5 6 0" fill="none"/></svg>`;

const CAROUSEL = `<svg viewBox="0 0 48 48" stroke="#1d2433" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M24 7V2l5 1.5-5 1.5" fill="#ffd23f"/><path d="M5 19L24 7l19 12z" fill="#ff5a4e"/><path d="M5 19q3.2 4 6.3 0 3.2 4 6.3 0 3.2 4 6.4 0 3.2 4 6.3 0 3.2 4 6.4 0 3.1 4 6.3 0" fill="#ffd23f"/><path d="M12 22v16M24 22v16M36 22v16" fill="none"/><rect x="8.5" y="27" width="7" height="5" rx="2" fill="#fffdf7"/><rect x="32.5" y="30" width="7" height="5" rx="2" fill="#fffdf7"/><rect x="4" y="38" width="40" height="5" rx="2" fill="#2ec4b6"/></svg>`;

const EMBLEMS: Record<string, string> = { pinecone: PINECONE, carousel: CAROUSEL };

/** Each cup's colour: its header band and the tint of its chips. */
export const CUP_COLORS: Record<string, { band: string; tint: string }> = {
  pinecone: { band: '#4f9a5a', tint: '#e7f3df' },
  carousel: { band: '#e0864e', tint: '#fbe6d6' },
};

/** The cup's emblem in a white disc. */
export function cupEmblem(cupId: string): HTMLElement {
  return drawing('cup-emblem', EMBLEMS[cupId] ?? PINECONE);
}

/** A trophy; `fill` gold for a win, grey for one still to win. */
export function trophy(fill = '#f5b800', stroke = '#1d2433'): string {
  return `<svg viewBox="0 0 24 24" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5h10v5.5a5 5 0 0 1-10 0z"/><path d="M7 5.5H4a3 3 0 0 0 3.3 4.2M17 5.5h3a3 3 0 0 1-3.3 4.2M12 14v3.5" fill="none"/><rect x="8" y="17.5" width="8" height="3" rx=".8"/></svg>`;
}

/** The big gold cup for the champion, with the cup's emblem picked out on it. */
export function bigTrophy(cupId: string): string {
  const mark =
    cupId === 'carousel'
      ? '<path d="M19.5 15.5L24 11l4.5 4.5z" fill="#ff5a4e" stroke-width="1"/><path d="M21 16v4M27 16v4M24 16v4" stroke-width="1"/>'
      : '<ellipse cx="24" cy="15.5" rx="4.2" ry="5.6" fill="#b0703a"/><path d="M20.5 13.5q1.75 1.6 3.5 0 1.75 1.6 3.5 0M20.2 17q1.9 1.7 3.8 0 1.9 1.7 3.8 0" fill="none" stroke-width="1"/>';
  return `<svg viewBox="0 0 48 48" stroke="#1d2433" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M13 9H7a5 5 0 0 0 6.5 8.5M35 9h6a5 5 0 0 1-6.5 8.5" fill="none" stroke-width="2.4"/><path d="M12 5h24v10a12 12 0 0 1-24 0z" fill="#f5b800"/><path d="M15.5 8v6.5a8.5 8.5 0 0 0 4 7.2" fill="none" stroke="#fff3b0" stroke-width="2"/>${mark}<path d="M21 27h6l1 5h-8z" fill="#f5b800"/><rect x="15" y="32" width="18" height="6" rx="1.5" fill="#1d2433"/></svg>`;
}

/**
 * A class badge with no rating, for rivals: they drive the class's pace car,
 * whose rating can sit below the class it sets the pace for.
 */
export function levelBadge(classId: string): HTMLElement {
  const badge = element('span', `class-badge class-${classId.toLowerCase()}`);
  badge.setAttribute('aria-label', `Class ${classId}`);
  badge.append(element('b', '', classId), 'Class');
  return badge;
}

/** Short labels for the rounds. */
export const ROUND_TAGS = ['QF', 'SF', 'F'] as const;

/** A track's picture with a round tag in its corner. */
export function trackThumb(trackId: string, tag: string | null, className = ''): HTMLElement {
  const box = element('div', ('cup-thumb ' + className).trim());
  const src = trackPreview(findTrack(trackId));
  if (src) {
    const img = element('img');
    img.src = src;
    img.alt = '';
    img.draggable = false;
    box.append(img);
  }
  if (tag) box.append(element('span', 'cup-thumb-tag', tag));
  return box;
}

/** The track's name, as the menus show it. */
export const trackName = (trackId: string) => findTrack(trackId).name;

/** A block in the driver's paint with their race number on it. */
export function carChip(driver: CupDriver, className = 'cup-car-chip'): HTMLElement {
  const chip = element('span', className, '#' + driver.paint.number);
  chip.style.background = driver.paint.body;
  // Light paints get dark numbers.
  const light = ['#f4f1ea', '#ffd23f', '#7bd389', '#9aa3ad'].includes(driver.paint.body);
  chip.style.color = light ? '#1d2433' : '#fffdf7';
  return chip;
}

/** Skill as filled and empty stars, read out as "Skill 3 of 5". */
export function stars(count: number): HTMLElement {
  const box = element('span', 'cup-stars', '★'.repeat(count) + '☆'.repeat(MAX_STARS - count));
  box.setAttribute('aria-label', `Skill ${count} of ${MAX_STARS}`);
  return box;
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

/** "(3) Michael Shoemaker", or "(5) You". */
export const seeded = (driver: CupDriver) => `(${driver.seed}) ${driver.name}`;

/** The driver's full name with any nickname, e.g. Ayrton "Magic" Sennett. */
export function fullName(driver: CupDriver): string {
  if (!driver.nickname) return driver.name;
  const [first, ...rest] = driver.name.split(' ');
  return `${first} “${driver.nickname}” ${rest.join(' ')}`;
}
