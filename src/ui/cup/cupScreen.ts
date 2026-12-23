// The frame every cup screen sits in: the cup's picture behind it, a header
// with a back button and the screen's name, and the big buttons.

import { BACK_ICON } from '../menuArt';
import { button, element, iconButton } from '../menuKit';
import { box, cupBackdrop } from './cupArt';

/**
 * A cup screen over the cup's backdrop. `kind` names it for the styles.
 * Leave the backdrop out (null) where the 3D view draws it.
 */
export function cupScreen(
  kind: string,
  backdropCupId: string | null,
  ...children: Node[]
): HTMLElement {
  const screen = box(`cup-screen ${kind}`, ...children);
  if (backdropCupId !== null) {
    const backdrop = element('div', 'cup-backdrop');
    backdrop.style.backgroundImage = `url("${cupBackdrop(backdropCupId)}")`;
    screen.prepend(backdrop);
  }
  return screen;
}

export const backButton = (label: string, back: () => void) => iconButton(label, BACK_ICON, back);

/** The header: back button, the screen's name on a tilted badge, then `extras` at the right. */
export function cupHeader(name: string, back: () => void, ...extras: Node[]): HTMLElement {
  return box(
    'cup-head',
    backButton('Back', back),
    element('h2', 'cup-badge', name),
    element('div', 'spacer'),
    ...extras,
  );
}

/** The screen's main button. */
export const mainButton = (text: string, onClick: () => void) => button(text, 'cup-cta', onClick);

/** A second, quieter choice beside it. */
export const sideButton = (text: string, onClick: () => void) =>
  button(text, 'cup-cta plain', onClick);
