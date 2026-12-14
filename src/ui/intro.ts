// The start overlay, shown until the first throttle press and again after a
// restart: the "Flat Out / Slot Racing" card for a race, or the Proving
// Ground card for the test track.

import { byId } from './dom';

export type IntroKind = 'race' | 'testDrive';

export interface Intro {
  show(kind: IntroKind): void;
  hide(): void;
}

export function createIntro(): Intro {
  const intro = byId('intro');
  const raceCard = byId('introRace');
  const testCard = byId('introTest');
  return {
    show(kind) {
      raceCard.hidden = kind !== 'race';
      testCard.hidden = kind !== 'testDrive';
      intro.classList.remove('gone');
    },
    hide: () => intro.classList.add('gone'),
  };
}
