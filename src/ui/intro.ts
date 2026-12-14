// The start overlay, shown until the first throttle press and again after a
// restart: the "Flat Out / Slot Racing" card for a race, the "Race
// yourself" card for a test drive, or the controls for two players.

import { byId } from './dom';

export type IntroKind = 'race' | 'testDrive' | 'twoPlayer';

export interface Intro {
  show(kind: IntroKind): void;
  hide(): void;
}

export function createIntro(): Intro {
  const intro = byId('intro');
  const raceCard = byId('introRace');
  const testCard = byId('introTest');
  const duoCard = byId('introDuo');
  return {
    show(kind) {
      raceCard.hidden = kind !== 'race';
      testCard.hidden = kind !== 'testDrive';
      duoCard.hidden = kind !== 'twoPlayer';
      intro.classList.remove('gone');
    },
    hide: () => intro.classList.add('gone'),
  };
}
