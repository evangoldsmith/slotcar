// Clock times that count up in place. Each character gets a slot of its own
// with a fixed width, as the game's font has no digits of equal width and the
// whole time would shift sideways as it counts.

import { element } from './menuKit';

/** Shows a time such as 1:23.45, changing only the characters that differ. */
export function setClockText(clock: HTMLElement, text: string): void {
  if (clock.childElementCount !== text.length) {
    clock.replaceChildren(...Array.from(text, () => element('span')));
  }
  Array.from(text, (character, i) => {
    const slot = clock.children[i];
    if (slot.textContent === character) return;
    slot.textContent = character;
    slot.className = character >= '0' && character <= '9' ? 'clock-digit' : 'clock-mark';
  });
}
