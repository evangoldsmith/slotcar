// A drive session: one track's world, a race on it, the car models, dust,
// camera, and the wiring from race events to HUD, sound and effects.
// A race session has a rival, starts from the lights and runs the track's
// laps to a results card; a test-drive session is solo, starts on the first
// press and shows a ghost lap (see testDriveGhost.ts). Pausing is simply not
// calling step().

import { createRace, type Race, type RaceEvent } from '../sim/race';
import type { CarDefinition, CarPaint } from '../sim/carStats';
import type { TrackDefinition } from '../sim/track';
import { createCameraRig, type CameraName } from '../render/camera';
import { createCarView, type CarView } from '../render/cars';
import { createDustPuffs } from '../render/particles';
import type { View } from '../render/renderer';
import { buildWorld } from '../render/world';
import type { Hud } from '../ui/hud';
import type { Intro, IntroKind } from '../ui/intro';
import type { Results } from '../ui/results';
import type { StartLightsView } from '../ui/startLights';
import { formatLapTime } from '../ui/format';
import type { Sound } from '../audio/sound';
import type { TestDriveGhost } from './testDriveGhost';

export type SessionKind = 'race' | 'testDrive';

export interface SessionDeps {
  view: View;
  hud: Hud;
  intro: Intro;
  sound: Sound;
  lights: StartLightsView;
  results: Results;
}

export interface Entrant {
  car: CarDefinition;
  paint: CarPaint;
}

export interface SessionSetup {
  kind: SessionKind;
  track: TrackDefinition;
  player: Entrant;
  rival: Entrant | null;
  cameraName: CameraName;
  /** Test drive only: records and shows ghost laps. */
  ghost?: TestDriveGhost;
}

export interface Session {
  readonly kind: SessionKind;
  readonly player: Entrant;
  readonly cameraName: CameraName;
  /** One fixed simulation step with the player's throttle. */
  step(throttle: boolean): void;
  /** Positions models, updates HUD and sound, and draws. */
  frame(dt: number, throttleHeld: boolean): void;
  /** Starts over on the grid, with the intro card up. */
  restart(): void;
  cycleCamera(): CameraName;
  /** Jumps the camera to its target, e.g. after a resize. */
  snapCamera(): void;
  dispose(): void;
}

/** A fresh seed per race. Math.random is fine here: the sim only sees the seed. */
const newSeed = () => Math.floor(Math.random() * 2 ** 32);

export function createSession(setup: SessionSetup, deps: SessionDeps): Session {
  const { view, hud, intro, sound, lights, results } = deps;
  const racing = setup.kind === 'race';
  const newRace = (): Race =>
    createRace({
      seed: newSeed(),
      track: setup.track,
      playerCar: setup.player.car,
      rivalCar: setup.rival?.car ?? null,
      start: racing ? 'lights' : 'firstPress',
      laps: racing ? setup.track.laps : null,
    });

  let race = newRace();
  const world = buildWorld(race.track);
  view.camera.far = world.cameraFar;
  view.camera.updateProjectionMatrix();
  const puffs = createDustPuffs(world.scene);
  const playerView: CarView = createCarView(world.scene, race.player, setup.player.paint);
  const rivalView: CarView | null =
    race.rival && setup.rival ? createCarView(world.scene, race.rival, setup.rival.paint) : null;
  const cameraRig = createCameraRig(view.camera, race.track, setup.cameraName);
  const ghost = setup.ghost ?? null;
  ghost?.attach(world.scene, race.track);

  const introKind: IntroKind = setup.kind === 'race' ? 'race' : 'testDrive';
  document.body.classList.toggle('mode-test', setup.kind === 'testDrive');
  hud.setCameraName(cameraRig.name);
  hud.showCar(setup.kind === 'testDrive' ? setup.player.car : null);
  intro.show(introKind);

  const names = {
    player: 'You · ' + setup.player.car.name,
    rival: 'Rival · ' + (setup.rival?.car.name ?? ''),
  };

  function handleEvent(event: RaceEvent): void {
    switch (event.type) {
      case 'raceStart':
        intro.hide();
        if (race.lights) sound.beep(true);
        break;
      case 'deslot':
        puffs.spawn(event.x, event.z);
        sound.crash();
        if (event.car === 'player') hud.showToast('OFF!');
        break;
      case 'respawn':
        if (event.car === 'player') hud.showToast('Back on!', true);
        break;
      case 'lapComplete':
        if (event.car === 'player') {
          const label = event.isNewBest && event.lap > 1 ? 'New best ' : 'Lap ';
          hud.showToast(label + formatLapTime(event.lapTime), true);
        }
        break;
      case 'newBest':
        break;
      case 'startLight':
        sound.beep(false);
        break;
      case 'jumpStart':
        hud.showToast('Jump start! +' + event.penalty + ' s', true);
        break;
      case 'finish':
        // When the player finishes last the results card opens at once instead.
        if (event.car === 'player' && !race.over) hud.showToast('Finish!');
        break;
      case 'raceOver':
        results.show(race, event.order, names);
        break;
    }
  }

  return {
    kind: setup.kind,
    player: setup.player,
    get cameraName() {
      return cameraRig.name;
    },
    step(throttle) {
      const events = race.step({ playerThrottle: throttle });
      ghost?.afterStep(throttle, race.player, events);
      for (const event of events) handleEvent(event);
    },
    frame(dt, throttleHeld) {
      puffs.update(dt);
      playerView.update(race.player);
      if (rivalView && race.rival) rivalView.update(race.rival);
      ghost?.frame();
      if (race.lights?.phase === 'lights') intro.hide();
      lights.update(race.lights, race.timing.clock);
      cameraRig.update(dt, race.player);
      hud.update(race, throttleHeld, ghost ? ghost.bestLap() : race.timing.cars.player.bestLap);
      if (ghost) {
        hud.setInfo(ghost.label());
        hud.setBests(ghost.bests());
      }
      hud.tick(dt);
      sound.updateMotor({
        speed: race.player.speed,
        throttleHeld,
        onTrack: race.player.mode === 'slotted',
      });
      view.render(world.scene);
    },
    restart() {
      race = newRace();
      results.hide();
      ghost?.reset();
      intro.show(introKind);
      cameraRig.snap();
    },
    cycleCamera() {
      const name = cameraRig.cycle();
      hud.setCameraName(name);
      return name;
    },
    snapCamera() {
      cameraRig.snap();
    },
    dispose() {
      results.hide();
      lights.update(null, 0);
      ghost?.detach();
      world.dispose();
    },
  };
}
