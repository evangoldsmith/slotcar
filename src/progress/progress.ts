// The player's progress during play: coins, owned cars, open tracks, medals,
// best time-trial laps and paints. Wraps the save data, applies the rules in
// progression.ts and hands every change to `persist` (localStorage in the
// game, nothing in tests).

import type { CarDefinition, CarPaint } from '../sim/carStats';
import type { SaveData } from '../save/saveData';
import {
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
  ownsCar(car: CarDefinition): boolean;
  /** Coins to buy the car, or null if it can't be bought (the starter). */
  price(car: CarDefinition): number | null;
  /** Buys the car if there are coins enough. Returns true if bought. */
  buyCar(car: CarDefinition): boolean;
  isTrackOpen(trackId: string): boolean;
  /** Pays out a one-player race and opens any tracks the win earns. */
  recordRace(trackId: string, outcome: RaceOutcome): RaceReward;
  /** Records a time-trial lap and pays any new medals. */
  recordTrialLap(
    trackId: string,
    carId: string,
    lapTime: number,
    times: MedalTimes,
  ): TrialLapReward;
  medal(trackId: string): Medal | null;
  /** Best time-trial lap on the track, seconds. */
  trialBest(trackId: string): number | null;
  paint(car: CarDefinition): CarPaint;
  setPaint(car: CarDefinition, paint: CarPaint): void;
}

export function createProgress(
  save: SaveData,
  persist: (save: SaveData) => void,
  config = PROGRESSION,
): Progress {
  const changed = () => persist(save);

  return {
    get coins() {
      return save.coins;
    },
    ownsCar: (car) => car.unlock.type === 'starter' || save.ownedCars.includes(car.id),
    price: (car) => (car.unlock.type === 'starter' ? null : car.unlock.coins),
    buyCar(car) {
      if (this.ownsCar(car)) return false;
      const price = this.price(car);
      if (price === null || save.coins < price) return false;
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
      changed();
      return { coins, openedTracks };
    },
    recordTrialLap(trackId, carId, lapTime, times) {
      const best = save.trialBests[trackId];
      const newBest = !best || lapTime < best.lapTime;
      if (newBest) save.trialBests[trackId] = { carId, lapTime };
      const medals = newMedals(save.medals[trackId] ?? null, medalFor(lapTime, times));
      const coins = medalCoins(medals, config);
      if (medals.length > 0) save.medals[trackId] = medals[medals.length - 1];
      save.coins += coins;
      if (newBest || medals.length > 0) changed();
      return { newBest, medals, coins };
    },
    medal: (trackId) => save.medals[trackId] ?? null,
    trialBest: (trackId) => save.trialBests[trackId]?.lapTime ?? null,
    paint: (car) => ({ ...(save.paints[car.id] ?? car.defaultPaint) }),
    setPaint(car, paint) {
      save.paints[car.id] = { ...paint };
      changed();
    },
  };
}
