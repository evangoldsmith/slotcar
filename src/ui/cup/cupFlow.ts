// Runs a cup from the menus: pick a class and cup, pick a car, meet the
// drivers, then three races with the points table after each, and the podium,
// which has already paid out. The races themselves are handed to the game as
// four-car sessions; the points are kept in sim/cup/cupRun.ts.

import { CAR_CLASSES, classOf, type CarClassId } from '../../sim/carClass';
import type { CarDefinition } from '../../sim/carStats';
import {
  createCupRun,
  isOver,
  PLAYER,
  standingOf,
  withResult,
  type CupRun,
} from '../../sim/cup/cupRun';
import { CUPS, type CupDefinition } from '../../sim/cup/cups';
import { rivalCarOn, rivalSkill, type CupDriver } from '../../sim/cup/field';
import { finishRace, runningOrder, type GroupRace } from '../../sim/groupRace';
import type { TrackDefinition } from '../../sim/track';
import { findTrack } from '../../sim/tracks';
import type { UiSoundName } from '../../audio/uiSounds';
import type { GroupEntry } from '../../modes/fourCar';
import type { CupReward, Progress } from '../../progress/progress';
import type { Pick } from '../menus';
import { cupBackdrop } from './cupArt';
import { buildCupCar, carsForClass } from './cupCar';
import { buildCupDrivers } from './cupDrivers';
import { buildCupEnd } from './cupEnd';
import { buildCupPostRace, type RaceReport } from './cupPostRace';
import { buildCupSelect } from './cupSelect';

/** The turntable behind the car screen. */
export interface CupTurntable {
  /** The picture behind the car. */
  setBackdrop(url: string): void;
  showCar(pick: Pick): void;
  turn(radians: number): void;
}

/** What the flow needs from the game around it. */
export interface CupFlowDeps {
  cars: readonly CarDefinition[];
  progress: Progress;
  /** The car as the player races it: their parts fitted, their paint. */
  fitted(car: CarDefinition): Pick;
  /** A picture of the car in this paint. */
  portrait(pick: Pick): string;
  turntable: CupTurntable;
  sound(name: UiSoundName): void;
  /** Shows a menu screen; `back` is what Esc does. */
  showScreen(build: () => HTMLElement[], back: () => void): void;
  showTitle(): void;
  openGarage(car: CarDefinition): void;
  /** Starts a cup race; the game calls `finish` once the player is home. */
  startRace(race: CupRaceSetup): void;
  /** True while this race is still the one on screen. */
  isRacing(race: GroupRace): boolean;
  /** Ends the race session, leaving the menus' backdrop. */
  leaveRace(): void;
}

export interface CupRaceSetup {
  track: TrackDefinition;
  player: Pick;
  /** The four drivers in lane order. */
  entries: readonly GroupEntry[];
  laps: number;
  finish(race: GroupRace): void;
}

export interface CupFlow {
  /** Opens the Cups screen. */
  show(): void;
  /** True while a cup screen is up; nothing shows behind it but the car screen's turntable. */
  readonly isShowing: boolean;
  /** Where the car screen wants the turntable, or null on the other screens. */
  stage(): DOMRect | null;
}

/** Wait after the player finishes before leaving the race, ms, so the finish can be seen. */
const FINISH_PAUSE_MS = 2000;
/** A fresh seed per cup. Math.random is fine here: the sim only sees the seed. */
const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** The last word of the name, for the small in-race list. */
const surname = (name: string) => name.split(' ').pop() ?? name;

export function createCupFlow(deps: CupFlowDeps): CupFlow {
  const { progress, cars } = deps;
  let classId: CarClassId = CAR_CLASSES[0].id;
  let cup: CupDefinition = CUPS[0];
  /** The last car picked per class. */
  const picked = new Map<CarClassId, CarDefinition>();
  let screen: HTMLElement | null = null;

  function present(build: () => HTMLElement, back: () => void): void {
    deps.showScreen(() => [(screen = build())], back);
  }

  const portraitOf = ({ car, paint }: CupDriver) => deps.portrait({ car, paint });

  function showSelect(): void {
    // Loaded now so it is there when the car screen opens.
    deps.turntable.setBackdrop(cupBackdrop(cup.id));
    present(
      () =>
        buildCupSelect({
          cars,
          progress,
          classId,
          cup,
          pickClass(id) {
            classId = id;
            showSelect();
          },
          pickCup(next) {
            cup = next;
            showSelect();
          },
          back: deps.showTitle,
          next: showCar,
        }),
      deps.showTitle,
    );
  }

  /** The car to show first: the last one picked, else the best owned, else one to buy. */
  function currentCar(): CarDefinition {
    const choices = carsForClass(cars, classId, progress);
    const owned = choices.filter((car) => progress.ownsCar(car));
    const last = picked.get(classId);
    if (last && choices.includes(last)) return last;
    return owned[owned.length - 1] ?? choices[0] ?? cars[0];
  }

  function showCar(): void {
    const car = currentCar();
    deps.turntable.showCar(deps.fitted(car));
    present(
      () =>
        buildCupCar({
          cup,
          classId,
          cars,
          progress,
          car,
          fitted: deps.fitted,
          portrait: deps.portrait,
          turn: deps.turntable.turn,
          pick(next) {
            picked.set(classId, next);
            showCar();
          },
          back: showSelect,
          openGarage: deps.openGarage,
          next: startCup,
        }),
      showSelect,
    );
  }

  /** Rivals drive cars of the level's class. */
  function looksFor(id: CarClassId): CarDefinition[] {
    const inClass = cars.filter((car) => classOf(car).id === id);
    return inClass.length > 0 ? inClass : [...cars];
  }

  /** Draws three new rivals and shows the field. */
  function startCup(): void {
    const car = currentCar();
    if (!progress.ownsCar(car) || !progress.isCupOpen(cup.id, classId)) return;
    const run = createCupRun(cup, classId, newSeed(), deps.fitted(car), looksFor(classId));
    present(
      () =>
        buildCupDrivers({
          run,
          portrait: portraitOf,
          back: showCar,
          start: () => race(run),
        }),
      showCar,
    );
  }

  function race(run: CupRun): void {
    const track = findTrack(run.tracks[run.results.length]);
    const you = run.drivers[PLAYER];
    const entries = run.drivers.map((driver): GroupEntry => ({
      name: surname(driver.name),
      paint: driver.paint,
      car: rivalCarOn(driver, run.classId, track.id),
      driver: driver.isPlayer
        ? { type: 'person' }
        : {
            type: 'ai',
            skill: rivalSkill(driver, track),
            personality: driver.personality,
            mistakeChance: 0,
          },
    }));
    deps.startRace({
      track,
      player: { car: you.car, paint: you.paint },
      entries,
      laps: run.laps,
      finish: (done) =>
        window.setTimeout(() => {
          if (deps.isRacing(done)) raceDone(run, track.id, done);
        }, FINISH_PAUSE_MS),
    });
  }

  function raceDone(before: CupRun, trackId: string, done: GroupRace): void {
    // The others may still be on their way; nobody has to watch.
    finishRace(done);
    const run = withResult(before, runningOrder(done.racers));
    const mine = done.racers[PLAYER].timing.cars.player;
    const report: RaceReport = {
      times: done.racers.map(({ standing }) => standing.finishTime),
      bestLap: mine.bestLap,
      newBest: progress.recordBestLap(trackId, mine.bestLap),
      offs: mine.deslots,
    };
    // Paid as soon as the last race is run, so leaving early loses nothing.
    const reward = isOver(run)
      ? progress.recordCup(run.cupId, run.classId, standingOf(run, PLAYER).place)
      : null;
    deps.leaveRace();
    const raceWon = run.results[run.results.length - 1][0] === PLAYER;
    deps.sound(raceWon ? 'win' : 'lose');
    present(
      () =>
        buildCupPostRace({
          run,
          report,
          portraits: run.drivers.map(portraitOf),
          sound: deps.sound,
          leave: () => leaveCup(run),
          next: () => (reward ? showEnd(run, reward) : race(run)),
        }),
      () => leaveCup(run),
    );
  }

  /** Back to the Cups screen; asks first if points would be lost. */
  function leaveCup(run: CupRun): void {
    if (isOver(run) || confirm('Leave the cup? Your points so far will be lost.')) showSelect();
  }

  function showEnd(run: CupRun, reward: CupReward): void {
    if (reward.place === 1) deps.sound('win');
    present(
      () =>
        buildCupEnd({
          run,
          reward,
          portraits: run.drivers.map(portraitOf),
          coins: progress.coins,
          cups: showSelect,
          again: startCup,
        }),
      showSelect,
    );
  }

  return {
    show: showSelect,
    get isShowing() {
      return screen?.isConnected ?? false;
    },
    stage: () => screen?.querySelector('.cup-stage')?.getBoundingClientRect() ?? null,
  };
}
