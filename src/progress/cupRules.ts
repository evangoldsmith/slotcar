// Which cup levels are open, and what a cup win opens. A cup level is one
// cup at one class (B, A or S). The first class of a cup is open from the
// start unless the cup names another cup whose first class must be won
// first; each higher class opens when the class below it is won in the same
// cup. Plain functions over the saved best places, so they test without a browser.

import { CAR_CLASSES, type CarClassId } from '../sim/carClass';
import { CUPS, findCup, type CupDefinition } from '../sim/cup/cups';

/** Best finishing place per cup level, keyed by cupKey(). */
export type CupResults = Readonly<Record<string, number>>;

export interface CupLevel {
  cupId: string;
  classId: CarClassId;
}

export const cupKey = (cupId: string, classId: CarClassId) => `${cupId}/${classId}`;

export const isCupWon = (results: CupResults, cupId: string, classId: CarClassId) =>
  results[cupKey(cupId, classId)] === 1;

/** The level whose win opens this one, or null if it is open from the start. */
export function levelNeededFor(
  cupId: string,
  classId: CarClassId,
  cups: readonly CupDefinition[] = CUPS,
): CupLevel | null {
  const index = CAR_CLASSES.findIndex((c) => c.id === classId);
  if (index > 0) return { cupId, classId: CAR_CLASSES[index - 1].id };
  const cup = cups.find((c) => c.id === cupId);
  return cup?.opensAfter ? { cupId: cup.opensAfter, classId: CAR_CLASSES[0].id } : null;
}

export function isCupLevelOpen(
  results: CupResults,
  cupId: string,
  classId: CarClassId,
  cups: readonly CupDefinition[] = CUPS,
): boolean {
  const key = levelNeededFor(cupId, classId, cups);
  return key === null || isCupWon(results, key.cupId, key.classId);
}

/** Why a level is locked, e.g. "Win Pinecone Cup B", or null if it is open. */
export function cupLockText(
  results: CupResults,
  cupId: string,
  classId: CarClassId,
  cups: readonly CupDefinition[] = CUPS,
): string | null {
  if (isCupLevelOpen(results, cupId, classId, cups)) return null;
  const key = levelNeededFor(cupId, classId, cups) as CupLevel;
  return `Win ${findCup(key.cupId).name} ${key.classId}`;
}

/** The levels a win at this one opens. */
export function levelsOpenedBy(
  cupId: string,
  classId: CarClassId,
  cups: readonly CupDefinition[] = CUPS,
): CupLevel[] {
  const opened: CupLevel[] = [];
  for (const cup of cups) {
    for (const { id } of CAR_CLASSES) {
      const key = levelNeededFor(cup.id, id, cups);
      if (key?.cupId === cupId && key.classId === classId)
        opened.push({ cupId: cup.id, classId: id });
    }
  }
  return opened;
}
