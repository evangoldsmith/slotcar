// Lists that scroll inside their panel while the screen around them stays
// still. Menus are rebuilt on every choice, so the lists' positions are read
// before and put back after.

import { element } from './menuKit';

/** A box that scrolls. Its class name is also how its position is remembered. */
export function scroller(className: string): HTMLElement {
  const box = element('div', className);
  box.dataset.scroller = className;
  return box;
}

const scrollersIn = (root: HTMLElement) => root.querySelectorAll<HTMLElement>('[data-scroller]');

/** Runs `rebuild`, then puts every list in `root` back where it was scrolled to. */
export function keepScroll(root: HTMLElement, rebuild: () => void): void {
  const positions = new Map(
    [...scrollersIn(root)].map((box) => [
      box.dataset.scroller,
      { left: box.scrollLeft, top: box.scrollTop },
    ]),
  );
  rebuild();
  for (const box of scrollersIn(root)) {
    const position = positions.get(box.dataset.scroller);
    if (position) box.scrollTo(position);
  }
}

/** Scrolls each list so the choice made in it can be seen. */
export function showChosen(root: HTMLElement): void {
  for (const box of scrollersIn(root)) {
    box
      .querySelector(':scope > [aria-checked="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
