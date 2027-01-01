// The start overlay, shown until the first throttle press and again after a
// restart: the "Rail Racers / Slot Car Racing" card for a race, the "Race
// yourself" card for a test drive, the time trial's card with its medal
// targets, or the controls for two or four players.

import { byId } from './dom';

export type IntroKind = 'race' | 'testDrive' | 'timeTrial' | 'twoPlayer' | 'fourPlayer';

export interface Intro {
  /** `detail` fills the time trial's targets line. */
  show(kind: IntroKind, detail?: string): void;
  hide(): void;
}

export function createIntro(): Intro {
  const intro = byId('intro');
  const raceCard = byId('introRace');
  const testCard = byId('introTest');
  const duoCard = byId('introDuo');
  const fourCard = byId('introFour');
  const trialCard = byId('introTrial');
  const trialTargets = byId('introTrialTargets');
  return {
    show(kind, detail = '') {
      raceCard.hidden = kind !== 'race';
      testCard.hidden = kind !== 'testDrive';
      trialCard.hidden = kind !== 'timeTrial';
      duoCard.hidden = kind !== 'twoPlayer';
      fourCard.hidden = kind !== 'fourPlayer';
      trialTargets.textContent = detail;
      intro.classList.remove('gone');
    },
    hide: () => intro.classList.add('gone'),
  };
}
