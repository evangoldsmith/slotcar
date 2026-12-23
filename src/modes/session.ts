// A drive session: one track's world, a race on it, the car models, dust,
// camera, and the wiring from race events to HUD, sound and effects.
// A race session has a rival, starts from the lights and runs its laps to a
// results card (with the coins it earned); a test-drive session is solo,
// starts on the first press and shows a ghost lap (see testDriveGhost.ts); a
// time trial is the same on a race track's single centre slot, with medal
// targets and coins for new medals. In a two-player race
// the rival's car is driven by a second person, and the view is either split
// (a follow camera per player) or the table view. Pausing is simply not
// calling step().

import type { GroupRace } from '../sim/groupRace';
import { createRace, type Race, type RaceEvent } from '../sim/race';
import type { RacerId } from '../sim/timing';
import type { Difficulty, Personality } from '../sim/ai';
import { AI_EASY_MISTAKES_PER_LAP } from '../sim/tuning';
import {
  refreshPhysics,
  withCurrentPhysics,
  type CarDefinition,
  type CarPaint,
} from '../sim/carStats';
import { isCustomDriving } from '../sim/driving';
import type { TrackDefinition } from '../sim/track';
import { carInTunnel } from '../sim/tunnel';
import * as THREE from 'three';
import { createCameraRig, type CameraName } from '../render/camera';
import { createCarMotion } from '../render/carMotion';
import { createCarView, type CarView } from '../render/cars';
import { createDustPuffs } from '../render/particles';
import type { View } from '../render/renderer';
import { buildWorld } from '../render/world';
import type { Hud } from '../ui/hud';
import type { Intro, IntroKind } from '../ui/intro';
import type { DuoHud } from '../ui/duoHud';
import { duelField } from '../ui/raceField';
import type { RaceRewardSummary, Results } from '../ui/results';
import type { Medal } from '../progress/progression';
import type { StartLightsView } from '../ui/startLights';
import { formatLapTime } from '../ui/format';
import type { Sound } from '../audio/sound';
import { engineForModel } from '../audio/engines';
import type { AutopilotView } from '../debug/autopilot';
import type { TestDriveGhost } from './testDriveGhost';

export type SessionKind = 'race' | 'testDrive' | 'timeTrial' | 'fourCar';

export interface SessionDeps {
  view: View;
  hud: Hud;
  intro: Intro;
  sound: Sound;
  lights: StartLightsView;
  results: Results;
  duoHud: DuoHud;
}

/** Each player's throttle: player 1 (or the only player) first. */
export type Throttles = readonly [boolean, boolean, boolean, boolean];

export interface Entrant {
  car: CarDefinition;
  paint: CarPaint;
}

/** What a time trial asks of the game's progress. */
export interface TimeTrialHooks {
  /** The medal targets, for the intro card. */
  targets: string;
  /** The HUD's info line, e.g. the next medal to chase. */
  info(): string;
  /** Best lap on the track so far, seconds. */
  best(): number | null;
  /** Records a finished lap; returns the best new medal and its toast, or null. */
  lap(lapTime: number): { medal: Medal; toast: string } | null;
}

export interface SessionSetup {
  kind: SessionKind;
  track: TrackDefinition;
  player: Entrant;
  rival: Entrant | null;
  cameraName: CameraName;
  /** Test drive and time trial: records and shows ghost laps. */
  ghost?: TestDriveGhost;
  /** Time trial only. */
  timeTrial?: TimeTrialHooks;
  /** Race only: laps to the finish (default the track's). */
  laps?: number;
  /** Race only: the player's lane, 0 (default) or 1. */
  lane?: number;
  /** Race only: pays out the finished race and returns lines for the results card. */
  onRaceOver?(race: Race, order: readonly RacerId[]): RaceRewardSummary;
  /** A race where a second person drives the rival's car. */
  twoPlayer?: boolean;
  /** How hard the AI rival drives (default normal). */
  difficulty?: Difficulty;
}

export interface Session {
  readonly kind: SessionKind;
  /** The race being driven; a restart replaces it. */
  readonly race: Race | GroupRace;
  /** What the debug autopilot needs to drive the player's car. */
  readonly autopilot: AutopilotView;
  readonly player: Entrant;
  readonly cameraName: CameraName;
  readonly twoPlayer: boolean;
  /** False for a cup race, which has to be raced to the end. */
  readonly canRestart: boolean;
  /** One fixed simulation step with each player's throttle. */
  step(throttles: Throttles): void;
  /**
   * Positions models, updates HUD and sound, and draws. `stepShare` is how far
   * the frame falls between the last two steps. `paused` keeps the engines
   * quiet while the race stands still.
   */
  frame(dt: number, held: Throttles, stepShare: number, paused?: boolean): void;
  /** Starts over on the grid, with the intro card up. */
  restart(): void;
  /** The debug tools changed the driving values: the cars take them on at once. */
  drivingChanged(): void;
  /** Switches camera (split screen and table view in two-player) and returns its name. */
  cycleCamera(): string;
  /** Jumps the camera to its target, e.g. after a resize. */
  snapCamera(): void;
  dispose(): void;
}

/** A fresh seed per race. Math.random is fine here: the sim only sees the seed. */
const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** Quick-race rival personalities per difficulty: an easy rival is never the aggressive one. */
const QUICK_RACE_PERSONALITIES: Record<'easy' | 'normal', readonly Personality[]> = {
  easy: ['steady', 'balanced'],
  normal: ['steady', 'balanced', 'aggressive'],
};
/** A personality for a fresh quick race; Math.random is fine, the sim only sees the choice. */
function rollPersonality(difficulty: 'easy' | 'normal'): Personality {
  const choices = QUICK_RACE_PERSONALITIES[difficulty];
  return choices[Math.floor(Math.random() * choices.length)];
}

export function createSession(setup: SessionSetup, deps: SessionDeps): Session {
  const { view, hud, intro, sound, lights, results, duoHud } = deps;
  const racing = setup.kind === 'race';
  const twoPlayer = racing && !!setup.twoPlayer && setup.rival !== null;
  /** The track's rival settings for the chosen difficulty; hard is the expert driver. */
  const rivalLevel = () => {
    if (setup.track.kind !== 'path') return {};
    const skill = setup.track.data.aiSkill;
    const difficulty = setup.difficulty ?? 'normal';
    return difficulty === 'hard'
      ? { rivalExpertSlip: skill.hard }
      : {
          rivalSkill: skill[difficulty],
          rivalPersonality: rollPersonality(difficulty),
          rivalMistakesPerLap: difficulty === 'easy' ? AI_EASY_MISTAKES_PER_LAP : 0,
        };
  };
  // Copies, so the debug tools can change how they drive mid-race.
  const playerCar = withCurrentPhysics(setup.player.car);
  const rivalCar = setup.rival && withCurrentPhysics(setup.rival.car);
  /** False once the cars have driven by debug values: such a race pays and records nothing. */
  let countsForReal = !isCustomDriving();
  const newRace = (): Race =>
    createRace({
      seed: newSeed(),
      track: setup.track,
      playerCar,
      rivalCar,
      start: racing ? 'lights' : 'firstPress',
      laps: racing ? (setup.laps ?? setup.track.laps) : null,
      playerLane: racing ? (setup.lane ?? 0) : 0,
      rivalHuman: twoPlayer,
      ...rivalLevel(),
    });

  let race = newRace();
  const { shadows } = view.graphics;
  const world = buildWorld(race.track, view.graphics);
  const { floor } = race.track;
  view.camera.far = world.cameraFar;
  view.camera.updateProjectionMatrix();
  const puffs = createDustPuffs(world.scene);
  const tunnelEcho = setup.track.kind === 'path' && setup.track.data.tunnel?.echo === true;
  const playerView: CarView = createCarView(
    world.scene,
    race.player,
    setup.player.paint,
    shadows,
    floor,
  );
  const rivalView: CarView | null =
    race.rival && setup.rival
      ? createCarView(world.scene, race.rival, setup.rival.paint, shadows, floor)
      : null;
  const playerMotion = createCarMotion();
  const rivalMotion = createCarMotion();
  const cameraRig = createCameraRig(
    view.camera,
    race.track,
    twoPlayer ? 'Table view' : setup.cameraName,
  );
  // Two players: a follow camera each for the split screen, or the table view.
  const splitCameras = twoPlayer
    ? [0, 1].map(
        () => new THREE.PerspectiveCamera(view.camera.fov, 1, view.camera.near, world.cameraFar),
      )
    : [];
  const splitRigs = splitCameras.map((camera) => createCameraRig(camera, race.track, 'Follow cam'));
  let split = twoPlayer && setup.cameraName !== 'Table view';
  const ghost = setup.ghost ?? null;
  ghost?.attach(world.scene, race.track);

  const trial = setup.timeTrial ?? null;
  const introKind: IntroKind = twoPlayer
    ? 'twoPlayer'
    : racing
      ? 'race'
      : trial
        ? 'timeTrial'
        : 'testDrive';
  document.body.classList.toggle('mode-test', setup.kind === 'testDrive');
  document.body.classList.remove('mode-cup');
  hud.setCameraName(split ? 'Split screen' : cameraRig.name);
  duoHud.show(
    twoPlayer && setup.rival
      ? {
          player: { name: 'P1 · ' + setup.player.car.name, paint: setup.player.paint },
          rival: { name: 'P2 · ' + setup.rival.car.name, paint: setup.rival.paint },
        }
      : null,
  );
  hud.showCar(setup.kind === 'testDrive' ? setup.player.car : null);
  intro.show(introKind, trial?.targets);

  const names = twoPlayer
    ? {
        player: 'Player 1 · ' + setup.player.car.name,
        rival: 'Player 2 · ' + (setup.rival?.car.name ?? ''),
      }
    : {
        player: 'You · ' + setup.player.car.name,
        rival: 'Rival · ' + (setup.rival?.car.name ?? ''),
      };
  /** The AI rival as the HUD shows it. */
  const rivalLabel =
    racing && setup.rival ? { name: 'Rival', color: setup.rival.paint.body } : null;
  /** Toasts name the player in two-player races. */
  const toastFor = (car: string, text: string) =>
    twoPlayer ? (car === 'player' ? 'P1 ' : 'P2 ') + text : text;
  const isHuman = (car: string) => car === 'player' || twoPlayer;

  function handleEvent(event: RaceEvent): void {
    switch (event.type) {
      case 'raceStart':
        intro.hide();
        if (race.lights) sound.beep(true);
        break;
      case 'deslot':
        puffs.spawn(event.x, event.z);
        sound.crash();
        if (isHuman(event.car)) hud.showToast(toastFor(event.car, 'OFF!'));
        break;
      case 'respawn':
        if (isHuman(event.car)) hud.showToast(toastFor(event.car, 'Back on!'), true);
        break;
      case 'lapComplete': {
        const medal =
          trial && countsForReal && event.car === 'player' ? trial.lap(event.lapTime) : null;
        if (medal) {
          hud.showToast(medal.toast);
          sound.ui(medal.medal);
        } else if (isHuman(event.car) && race.laps !== null && event.lap === race.laps - 1) {
          // The lap just done leaves one to go.
          hud.showToast(toastFor(event.car, 'Final lap!'));
          sound.ui('finalLap');
        } else if (isHuman(event.car)) {
          const label = event.isNewBest && event.lap > 1 ? 'New best ' : 'Lap ';
          hud.showToast(toastFor(event.car, label + formatLapTime(event.lapTime)), true);
        }
        break;
      }
      case 'newBest':
        break;
      case 'startLight':
        sound.beep(false);
        break;
      case 'jumpStart':
        hud.showToast(toastFor(event.car, 'Jump start! +' + event.penalty + ' s'), true);
        break;
      case 'finish':
        // When the player finishes last the results card opens at once instead.
        if (isHuman(event.car) && !race.over) hud.showToast(toastFor(event.car, 'Finish!'));
        break;
      case 'raceOver':
        // Two players always have a winner to cheer; alone, only a win does.
        sound.ui(twoPlayer || event.order[0] === 'player' ? 'win' : 'lose');
        results.show(
          race,
          event.order,
          names,
          twoPlayer,
          (countsForReal && setup.onRaceOver?.(race, event.order)) || null,
        );
        break;
    }
  }

  return {
    kind: setup.kind,
    get race() {
      return race;
    },
    get autopilot() {
      return race;
    },
    player: setup.player,
    get cameraName() {
      if (twoPlayer) return split ? 'Follow cam' : 'Table view';
      return cameraRig.name;
    },
    twoPlayer,
    canRestart: true,
    step([throttle, secondThrottle]) {
      playerMotion.beforeStep(race.player);
      if (race.rival) rivalMotion.beforeStep(race.rival);
      const events = race.step({ playerThrottle: throttle, rivalThrottle: secondThrottle });
      ghost?.afterStep(throttle, race.player, events);
      for (const event of events) handleEvent(event);
    },
    frame(dt, held, stepShare, paused = false) {
      // The cars as drawn this frame; the HUD and sound read the race itself.
      const player = playerMotion.at(race.player, stepShare);
      const rival = race.rival && rivalMotion.at(race.rival, stepShare);
      puffs.update(dt);
      world.update(dt);
      playerView.update(player);
      playerView.shade(carInTunnel(race.track, player), dt);
      if (rivalView && rival) {
        rivalView.update(rival);
        rivalView.shade(carInTunnel(race.track, rival), dt);
      }
      ghost?.frame(stepShare);
      if (race.lights?.phase === 'lights') intro.hide();
      lights.update(race.lights, race.timing.clock);
      // In two-player races the table view keeps both cars in frame.
      cameraRig.update(dt, player, twoPlayer && rival ? [rival] : []);
      if (rival) {
        splitRigs[0]?.update(dt, player);
        splitRigs[1]?.update(dt, rival);
      }
      if (twoPlayer)
        duoHud.update(race, [held[0], held[1]], split && innerHeight > innerWidth * 0.9);
      else {
        const best = trial && countsForReal ? trial.best() : ghost ? ghost.bestLap() : null;
        const field = rivalLabel && duelField(race.standings, rivalLabel);
        hud.update(race, held[0], best ?? race.timing.cars.player.bestLap, field);
      }
      if (trial) hud.setInfo(trial.info());
      else if (ghost) {
        hud.setInfo(ghost.label());
        hud.setBests(ghost.bests());
      }
      hud.tick(dt);
      // Each player hears their own car's engine; the AI rival stays quiet.
      const drivers = twoPlayer && race.rival ? [race.player, race.rival] : [race.player];
      sound.updateEngines(
        (paused ? [] : drivers).map((car) => ({
          engine: engineForModel(car.definition.model),
          speed: car.speed,
          throttle: car.throttle,
          onTrack: car.mode === 'slotted',
        })),
      );
      sound.setEcho(tunnelEcho && drivers.some((car) => carInTunnel(race.track, car)));
      if (split && splitCameras.length === 2) {
        view.renderSplit(world.scene, splitCameras[0], splitCameras[1]);
      } else {
        view.render(world.scene);
      }
    },
    restart() {
      countsForReal = !isCustomDriving();
      race = newRace();
      results.hide();
      ghost?.reset();
      intro.show(introKind, trial?.targets);
      cameraRig.snap();
      for (const rig of splitRigs) rig.snap();
    },
    drivingChanged() {
      if (isCustomDriving()) countsForReal = false;
      refreshPhysics(playerCar);
      if (rivalCar) refreshPhysics(rivalCar);
      // The ghost, and the lap being recorded, drove by the old values.
      ghost?.reset();
    },
    cycleCamera() {
      if (twoPlayer) {
        split = !split;
        const name = split ? 'Split screen' : 'Table view';
        hud.setCameraName(name);
        hud.showToast(name, true);
        return name;
      }
      const name = cameraRig.cycle();
      hud.setCameraName(name);
      return name;
    },
    snapCamera() {
      cameraRig.snap();
      for (const rig of splitRigs) rig.snap();
    },
    dispose() {
      results.hide();
      duoHud.show(null);
      lights.update(null, 0);
      ghost?.detach();
      world.dispose();
    },
  };
}
