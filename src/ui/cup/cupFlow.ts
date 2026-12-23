// Runs a cup from the menus: the Cups screen, the draw, the round intro, the
// race (handed to the game as a cup race), the bracket between rounds, and
// the knocked-out or champion screen at the end, which pays the place. The
// races the player isn't in are run a slice at a time on timers, while the
// player reads the round intro or the screen says the round is finishing,
// so the page never freezes for long.

import type { Personality } from '../../sim/ai';
import { classOf, type CarClassId } from '../../sim/carClass';
import type { CarDefinition } from '../../sim/carStats';
import {
  createCupRun,
  driver,
  isComplete,
  opponentEntry,
  pendingAiMatches,
  playerMatch,
  playerOut,
  playerPlacing,
  playerSeed,
  recordMatch,
  runNextAiMatch,
  type CupMatch,
  type CupRun,
} from '../../sim/cup/bracket';
import type { MatchSide } from '../../sim/cup/aiMatch';
import { findCup, type CupDefinition } from '../../sim/cup/cups';
import type { Race } from '../../sim/race';
import type { RacerId } from '../../sim/timing';
import type { TrackDefinition } from '../../sim/track';
import { findTrack } from '../../sim/tracks';
import type { CupReward, Progress } from '../../progress/progress';
import { fittedRating } from '../classBadge';
import { element, screenHeader } from '../menuKit';
import type { Pick } from '../menus';
import { buildCupBracket } from './cupBracket';
import { buildCupChampion } from './cupChampion';
import { buildCupDraw } from './cupDraw';
import { buildCupKnockout } from './cupKnockout';
import { buildCupMatchup } from './cupMatchup';
import { buildCupSelect } from './cupSelect';

/** What the flow needs from the game around it. */
export interface CupFlowDeps {
  cars: readonly CarDefinition[];
  progress: Progress;
  /** The car as the player races it: their parts fitted, their paint. */
  fitted(car: CarDefinition): Pick;
  /** Shows a menu screen; `back` is what Esc and the back button do. */
  showScreen(build: () => HTMLElement[], back: () => void): void;
  showTitle(): void;
  /** Starts a cup race; the game calls `finish` once both cars are home. */
  startRace(race: CupRaceSetup): void;
  /** Ends the race session, leaving the menus' backdrop. */
  leaveRace(): void;
}

export interface CupRaceSetup {
  track: TrackDefinition;
  player: Pick;
  rival: Pick;
  rivalSkill: number;
  rivalPersonality: Personality;
  laps: number;
  finish(race: Race, order: readonly RacerId[]): void;
}

export interface CupFlow {
  /** Opens the Cups screen. */
  show(): void;
}

/** Wait after the race ends before leaving it, ms, so the finish can be seen. */
const FINISH_PAUSE_MS = 1600;
/** A fresh seed per cup run. Math.random is fine here: the sim only sees the seed. */
const newSeed = () => Math.floor(Math.random() * 2 ** 32);

export function createCupFlow(deps: CupFlowDeps): CupFlow {
  const { progress } = deps;
  const owned = () => deps.cars.filter((car) => progress.ownsCar(car));
  /** The car to enter with: the last one picked, else the best owned car. */
  let pickId: string | null = null;
  let run: CupRun | null = null;
  /** The timer running the other races in the background, if any. */
  let settling = 0;

  const pickedCar = () =>
    owned().find((car) => car.id === pickId) ?? owned()[owned().length - 1] ?? deps.cars[0];

  function stopSettling(): void {
    clearTimeout(settling);
    settling = 0;
  }

  /** Runs the races the player isn't in, one per timer tick, then calls `done`. */
  function settle(current: CupRun, done?: () => void): void {
    stopSettling();
    const tick = () => {
      if (run !== current) return;
      if (runNextAiMatch(current)) settling = window.setTimeout(tick, 0);
      else {
        settling = 0;
        done?.();
      }
    };
    settling = window.setTimeout(tick, 0);
  }

  function showSelect(): void {
    stopSettling();
    run = null;
    const build = (): HTMLElement[] =>
      buildCupSelect({
        cars: deps.cars,
        progress,
        pick: pickedCar(),
        choose(car) {
          pickId = car.id;
          deps.showScreen(build, deps.showTitle);
        },
        enter: (cup, classId) => startRun(cup, classId),
        back: deps.showTitle,
      });
    deps.showScreen(build, deps.showTitle);
  }

  /** Rivals drive cars of the level's class where there are some, else any garage car. */
  function looksFor(classId: CarClassId): CarDefinition[] {
    const inClass = deps.cars.filter((car) => classOf(car).id === classId);
    return inClass.length > 0 ? inClass : [...deps.cars];
  }

  function startRun(cup: CupDefinition, classId: CarClassId): void {
    const car = pickedCar();
    if (fittedRating(car, progress).carClass.id !== classId) return;
    run = createCupRun(cup, classId, newSeed(), deps.fitted(car), looksFor(classId));
    const current = run;
    deps.showScreen(
      () =>
        buildCupDraw({ run: current, coins: progress.coins, back: showSelect, next: showMatchup }),
      showSelect,
    );
    settle(current);
  }

  function showMatchup(): void {
    const current = run;
    const match = current && playerMatch(current);
    if (!current || !match) return;
    deps.showScreen(
      () =>
        buildCupMatchup({
          run: current,
          match,
          coins: progress.coins,
          back: showSelect,
          race: () => race(current, match),
        }),
      showSelect,
    );
    settle(current);
  }

  function race(current: CupRun, match: CupMatch): void {
    stopSettling();
    // Anything still to run in this round is run now, before the race.
    while (pendingAiMatches(current).some((m) => m.round === match.round)) runNextAiMatch(current);
    const rival = opponentEntry(current, match);
    const you = driver(current, playerSeed(current));
    deps.startRace({
      track: findTrack(current.tracks[match.round]),
      player: { car: you.car, paint: you.paint },
      rival: { car: rival.car, paint: rival.driver.paint },
      rivalSkill: rival.skill,
      rivalPersonality: rival.personality,
      laps: current.laps,
      finish(raceDone) {
        const side = (id: RacerId): MatchSide => ({
          raceTime: raceDone.standings[id].finishTime ?? Infinity,
          bestLap: raceDone.timing.cars[id].bestLap ?? Infinity,
          deslots: raceDone.timing.cars[id].deslots,
        });
        recordMatch(current, match, side('player'), side('rival'));
        window.setTimeout(() => {
          if (run !== current) return;
          deps.leaveRace();
          afterRace(current);
        }, FINISH_PAUSE_MS);
      },
    });
  }

  function afterRace(current: CupRun): void {
    if (!playerOut(current) && !isComplete(current)) {
      deps.showScreen(
        () =>
          buildCupBracket({
            run: current,
            coins: progress.coins,
            back: showSelect,
            next: showMatchup,
          }),
        showSelect,
      );
      return;
    }
    // Out, or champion: run the rest of the cup, then pay the place.
    deps.showScreen(() => finishingScreen(current), showSelect);
    settle(current, () => {
      const place = playerPlacing(current)?.place ?? 8;
      const reward = progress.recordCup(current.cupId, current.classId, place);
      showEnd(current, reward);
    });
  }

  function finishingScreen(current: CupRun): HTMLElement[] {
    const box = element('div', 'cup-finishing');
    box.append(
      element('h2', 'cup-shout', playerOut(current) ? 'Knocked out' : 'Champion!'),
      element('p', 'menu-note', `Running the rest of the ${findCup(current.cupId).name}…`),
    );
    return [screenHeader('Cup', progress.coins, showSelect), box];
  }

  function showEnd(current: CupRun, reward: CupReward): void {
    const context = {
      run: current,
      reward,
      coins: progress.coins,
      retry: () => startRun(findCup(current.cupId), current.classId),
      cups: showSelect,
    };
    const champion = reward.place === 1;
    deps.showScreen(
      () => (champion ? buildCupChampion({ ...context, progress }) : buildCupKnockout(context)),
      showSelect,
    );
  }

  return { show: showSelect };
}
