// The player's progress during play: coins, owned cars, open tracks, medals,
// best time-trial laps, paints, parts and cup finishes. Wraps the save data, applies the rules in
// progression.ts and hands every change to `persist` (localStorage in the
// game, nothing in tests).

import { CAR_CLASSES, classOf, type CarClassId } from '../sim/carClass';
import type { Build, CarDefinition, CarPaint } from '../sim/carStats';
import {
  cleanBuild,
  findPart,
  isBuildAllowed,
  PARTS,
  withPart,
  type PartsCatalog,
  type SlotId,
} from '../sim/parts';
import type { SaveData } from '../save/saveData';
import { cupCoins, CUPS, findCup } from '../sim/cup/cups';
import {
  cupKey,
  cupLockText,
  isCupLevelOpen,
  isCupWon,
  levelsOpenedBy,
  type CupLevel,
} from './cupRules';
import {
  countsForStage,
  medalCoins,
  medalFor,
  newMedals,
  PROGRESSION,
  raceCoins,
  tracksOpenedBy,
  unlockRuleFor,
  type Medal,
  type MedalTimes,
  type RaceOutcome,
} from './progression';

export interface RaceReward {
  coins: number;
  /** Ids of tracks this race opened. */
  openedTracks: string[];
  /** True if the win was new for its class's stage. */
  stageWin: boolean;
  /** Classes whose cars this race opened for purchase. */
  openedClasses: CarClassId[];
  /** True if the race beat the player's earlier best race lap on the track. */
  newBestLap: boolean;
}

/** A class's stage: the stage tracks won in it so far, out of all of them. */
export interface StageProgress {
  won: string[];
  tracks: readonly string[];
  done: boolean;
}

/** What finishing a cup paid and opened. */
export interface CupReward {
  place: number;
  coins: number;
  /** True if this beat the player's earlier best place at the level. */
  newBest: boolean;
  /** Cup levels this win opened. */
  openedLevels: CupLevel[];
  /** Tracks this win opened for quick races and time trials. */
  openedTracks: string[];
}

export interface TrialLapReward {
  /** True if this lap is the track's best time-trial lap so far. */
  newBest: boolean;
  /** Medals earned for the first time with this lap, easiest first. */
  medals: Medal[];
  coins: number;
}

export interface Progress {
  readonly coins: number;
  /** Debug menu only: adds (or takes) coins without racing. */
  addTestCoins(coins: number): void;
  /** Debug menu only: owns every car, opens every track and wins every class stage. */
  unlockAll(carIds: readonly string[], trackIds: readonly string[]): void;
  /** Debug menu only: opens every cup level, by winning all but the last level of each cup. */
  openAllCups(): void;
  /** The stage tracks won in this class. */
  stage(classId: CarClassId): StageProgress;
  /** True if cars of this class can be bought: the first class, or once the class below's stage (or a higher one) is won. */
  isClassOpen(classId: CarClassId): boolean;
  ownsCar(car: CarDefinition): boolean;
  /** Coins to buy the car, or null if it can't be bought (the starter). */
  price(car: CarDefinition): number | null;
  /** Buys the car if its class is open and there are coins enough. Returns true if bought. */
  buyCar(car: CarDefinition): boolean;
  isTrackOpen(trackId: string): boolean;
  /** Pays out a one-player race and opens any tracks and classes the win earns. */
  recordRace(trackId: string, outcome: RaceOutcome): RaceReward;
  /** Records a time-trial lap, with the parts fitted for it, and pays any new medals. */
  recordTrialLap(
    trackId: string,
    carId: string,
    lapTime: number,
    times: MedalTimes,
    build?: Build,
  ): TrialLapReward;
  /** Best finishing place at a cup level, or null if never finished. */
  cupBest(cupId: string, classId: CarClassId): number | null;
  isCupOpen(cupId: string, classId: CarClassId): boolean;
  /** Why a cup level is locked, e.g. "Win Pinecone Cup B", or null if open. */
  cupLock(cupId: string, classId: CarClassId): string | null;
  /**
   * Pays out a finished cup run by the player's place out of 4. A win opens
   * the next levels, and the cup's tracks for quick races and time trials.
   */
  recordCup(cupId: string, classId: CarClassId, place: number): CupReward;
  /** Records the best lap of a race. Returns true if it beat an earlier best on the track. */
  recordBestLap(trackId: string, lap: number | null): boolean;
  medal(trackId: string): Medal | null;
  /** Best time-trial lap on the track, seconds. */
  trialBest(trackId: string): number | null;
  paint(car: CarDefinition): CarPaint;
  setPaint(car: CarDefinition, paint: CarPaint): void;
  /** The parts fitted to the car. */
  build(car: CarDefinition): Build;
  ownsPart(car: CarDefinition, partId: string): boolean;
  /**
   * Buys a part for an owned car and fits it, if there are coins enough and
   * the build stays within the limit. Returns true if bought.
   */
  buyPart(car: CarDefinition, slot: SlotId, partId: string): boolean;
  /**
   * Fits a part already bought, or the stock part (null), if the build stays
   * within the limit. Returns true if fitted.
   */
  fitPart(car: CarDefinition, slot: SlotId, partId: string | null): boolean;
}

export function createProgress(
  save: SaveData,
  persist: (save: SaveData) => void,
  config = PROGRESSION,
  catalog: PartsCatalog = PARTS,
): Progress {
  const changed = () => persist(save);
  const partsOf = (car: CarDefinition) => {
    save.parts[car.id] ??= { owned: [], fitted: {} };
    return save.parts[car.id];
  };
  /** Keeps the lap if it is the track's best race lap; true if it beat an earlier one. */
  const keepBestLap = (trackId: string, lap: number | null): boolean => {
    const previous = save.raceBests[trackId];
    if (lap === null || (previous !== undefined && lap >= previous)) return false;
    save.raceBests[trackId] = lap;
    return previous !== undefined;
  };

  return {
    get coins() {
      return save.coins;
    },
    addTestCoins(coins) {
      save.coins += coins;
      changed();
    },
    unlockAll(carIds, trackIds) {
      save.ownedCars = [...new Set([...save.ownedCars, ...carIds])];
      save.openedTracks = [...new Set([...save.openedTracks, ...trackIds])];
      for (const { id } of CAR_CLASSES) save.classWins[id] = [...config.classStage.tracks];
      changed();
    },
    openAllCups() {
      for (const cup of CUPS) {
        for (const { id } of CAR_CLASSES.slice(0, -1)) save.cups[cupKey(cup.id, id)] = 1;
      }
      changed();
    },
    stage(classId) {
      const tracks = config.classStage.tracks;
      const won = tracks.filter((t) => save.classWins[classId]?.includes(t));
      return { won, tracks, done: won.length === tracks.length };
    },
    isClassOpen(classId) {
      const index = CAR_CLASSES.findIndex((c) => c.id === classId);
      return index <= 0 || CAR_CLASSES.slice(index - 1).some((c) => this.stage(c.id).done);
    },
    ownsCar: (car) => car.unlock.type === 'starter' || save.ownedCars.includes(car.id),
    price: (car) => (car.unlock.type === 'starter' ? null : car.unlock.coins),
    buyCar(car) {
      if (this.ownsCar(car)) return false;
      const price = this.price(car);
      if (price === null || save.coins < price) return false;
      if (!this.isClassOpen(classOf(car).id)) return false;
      save.coins -= price;
      save.ownedCars.push(car.id);
      changed();
      return true;
    },
    isTrackOpen: (trackId) =>
      unlockRuleFor(trackId, config) === null || save.openedTracks.includes(trackId),
    recordRace(trackId, outcome) {
      const coins = raceCoins(outcome, config);
      const openedTracks = outcome.won
        ? tracksOpenedBy(trackId, outcome.difficulty, config).filter(
            (id) => !save.openedTracks.includes(id),
          )
        : [];
      save.coins += coins;
      save.openedTracks.push(...openedTracks);
      const wins = (save.classWins[outcome.carClass] ??= []);
      const stageWin = countsForStage(trackId, outcome, config) && !wins.includes(trackId);
      const wasOpen = CAR_CLASSES.map((c) => this.isClassOpen(c.id));
      if (stageWin) wins.push(trackId);
      const openedClasses = CAR_CLASSES.filter((c, i) => !wasOpen[i] && this.isClassOpen(c.id)).map(
        (c) => c.id,
      );
      const newBestLap = keepBestLap(trackId, outcome.bestLap ?? null);
      changed();
      return { coins, openedTracks, stageWin, openedClasses, newBestLap };
    },
    recordTrialLap(trackId, carId, lapTime, times, build = {}) {
      const best = save.trialBests[trackId];
      const newBest = !best || lapTime < best.lapTime;
      if (newBest) save.trialBests[trackId] = { carId, lapTime, build: { ...build } };
      const medals = newMedals(save.medals[trackId] ?? null, medalFor(lapTime, times));
      const coins = medalCoins(medals, config);
      if (medals.length > 0) save.medals[trackId] = medals[medals.length - 1];
      save.coins += coins;
      if (newBest || medals.length > 0) changed();
      return { newBest, medals, coins };
    },
    cupBest: (cupId, classId) => save.cups[cupKey(cupId, classId)] ?? null,
    isCupOpen: (cupId, classId) => isCupLevelOpen(save.cups, cupId, classId),
    cupLock: (cupId, classId) => cupLockText(save.cups, cupId, classId),
    recordCup(cupId, classId, place) {
      const key = cupKey(cupId, classId);
      const before = save.cups[key];
      const newBest = before === undefined || place < before;
      const wasWon = isCupWon(save.cups, cupId, classId);
      if (newBest) save.cups[key] = place;
      const coins = cupCoins(place, classId);
      save.coins += coins;
      const won = place === 1 && !wasWon;
      const openedLevels = won ? levelsOpenedBy(cupId, classId) : [];
      const openedTracks =
        place === 1 ? findCup(cupId).tracks.filter((id) => !this.isTrackOpen(id)) : [];
      save.openedTracks.push(...openedTracks);
      changed();
      return { place, coins, newBest, openedLevels, openedTracks };
    },
    recordBestLap(trackId, lap) {
      const beaten = keepBestLap(trackId, lap);
      changed();
      return beaten;
    },
    medal: (trackId) => save.medals[trackId] ?? null,
    trialBest: (trackId) => save.trialBests[trackId]?.lapTime ?? null,
    paint: (car) => ({ ...(save.paints[car.id] ?? car.defaultPaint) }),
    setPaint(car, paint) {
      save.paints[car.id] = { ...paint };
      changed();
    },
    build(car) {
      const parts = save.parts[car.id];
      if (!parts) return {};
      const owned = Object.fromEntries(
        Object.entries(parts.fitted).filter(([, partId]) => parts.owned.includes(partId)),
      );
      return cleanBuild(owned, catalog);
    },
    ownsPart: (car, partId) => save.parts[car.id]?.owned.includes(partId) ?? false,
    buyPart(car, slot, partId) {
      const part = findPart(slot, partId, catalog);
      if (!part || !this.ownsCar(car) || this.ownsPart(car, partId)) return false;
      if (save.coins < part.price) return false;
      if (!isBuildAllowed(withPart(this.build(car), slot, partId), catalog)) return false;
      save.coins -= part.price;
      const parts = partsOf(car);
      parts.owned.push(partId);
      parts.fitted[slot] = partId;
      changed();
      return true;
    },
    fitPart(car, slot, partId) {
      if (partId !== null && (!findPart(slot, partId, catalog) || !this.ownsPart(car, partId))) {
        return false;
      }
      if (!isBuildAllowed(withPart(this.build(car), slot, partId), catalog)) return false;
      const parts = partsOf(car);
      parts.fitted = { ...withPart(parts.fitted, slot, partId) };
      changed();
      return true;
    },
  };
}
