// The start overlay ("Flat Out / Slot Racing"), shown until the race starts
// and again after a restart.

import { byId } from './dom';

export interface Intro {
  show(): void;
  hide(): void;
}

export function createIntro(): Intro {
  const intro = byId('intro');
  return {
    show: () => intro.classList.remove('gone'),
    hide: () => intro.classList.add('gone'),
  };
}
