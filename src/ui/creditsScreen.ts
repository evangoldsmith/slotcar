// The credits and privacy screen, opened from Settings.

import { VERSION } from '../version';
import { element, screenHeader } from './menuKit';

function link(text: string, href: string): HTMLAnchorElement {
  const el = element('a', 'menu-link', text);
  el.href = href;
  el.target = '_blank';
  el.rel = 'noopener';
  return el;
}

const label = (text: string) => element('h3', 'menu-label', text);
const note = (text: string) => element('p', 'menu-note', text);

/** Keep the privacy part true: it has to change if the game ever gets ads, accounts or a visitor counter. */
export function creditsScreen(back: () => void): HTMLElement[] {
  const card = element('div', 'settings-card');
  card.append(
    label('Credits'),
    note('Built with three.js for the 3D graphics and set in the Fredoka font.'),
    link('Open-source licenses', './licenses.txt'),
    note(
      'The game is not connected with, or approved by, any car maker, sponsor or racing driver.',
    ),
    label('Privacy'),
    note(
      'Your progress and settings are saved in this browser only. The game has no accounts, ads or cookies, and it does not track you.',
    ),
    note(
      'Like any website, the service that hosts the game sees your IP address when the page loads and may keep it in its logs.',
    ),
    note('A problem report holds only what you see in it, and is sent only when you send it.'),
    note('Reset saved data in Settings deletes everything the game has saved.'),
    element('p', 'menu-note', `Version ${VERSION}`),
  );
  return [screenHeader('Credits', null, back), card];
}
