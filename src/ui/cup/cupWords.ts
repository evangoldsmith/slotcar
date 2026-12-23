// What the cup screens say about the points: who leads and by how much, what
// the player needs from the last race, and how the cup ended.

import {
  lastRaceStakes,
  PLAYER,
  standingOf,
  standings,
  type CupRun,
  type LastRaceStakes,
} from '../../sim/cup/cupRun';
import { formatPlace } from '../format';

const points = (count: number) => (count === 1 ? '1 point' : `${count} points`);

/** The gap that matters to the player: to second place when leading, else to the leader. */
function rivalry(run: CupRun) {
  const table = standings(run);
  const you = standingOf(run, PLAYER);
  const other = you.place === 1 ? table[1] : table[0];
  return {
    leading: you.place === 1,
    gap: Math.abs(you.total - other.total),
    name: run.drivers[other.driver].name,
  };
}

function whereYouStand(run: CupRun): string {
  const { leading, gap, name } = rivalry(run);
  if (gap === 0) {
    return leading
      ? `Level on points with ${name}, but you finished ahead last time.`
      : `Level on points with ${name}, who finished ahead last time.`;
  }
  return leading ? `You lead by ${points(gap)}.` : `You are ${points(gap)} behind ${name}.`;
}

function whatItTakes({ safePlace, bestPossible }: LastRaceStakes, run: CupRun): string {
  if (bestPossible > 1) {
    return bestPossible === run.drivers.length
      ? 'The cup is out of reach, so race for pride.'
      : `The cup is out of reach, but ${formatPlace(bestPossible)} is still on.`;
  }
  if (safePlace === null) return 'Win this one and hope the others slip up.';
  if (safePlace === run.drivers.length) return 'The cup is already yours!';
  if (safePlace === 1) return 'Win this one and the cup is yours.';
  return `Finish ${formatPlace(safePlace)} or better and the cup is yours.`;
}

/** Where the player stands after a race and, before the last one, what it takes. */
export function nextRaceLine(run: CupRun): string {
  const stakes = lastRaceStakes(run);
  const left = run.tracks.length - run.results.length;
  return `${whereYouStand(run)} ${stakes ? whatItTakes(stakes, run) : `${left} races to go.`}`;
}

/** How the finished cup went for the player. */
export function cupEndLine(run: CupRun): string {
  const { leading, gap, name } = rivalry(run);
  if (gap === 0) {
    return leading
      ? `Level with ${name}, but you finished ahead in the last race`
      : `Level with ${name}, who finished ahead in the last race`;
  }
  if (leading) return `You won the cup by ${points(gap)}`;
  return gap === 1 ? `One point short of ${name}` : `${points(gap)} short of ${name}`;
}
