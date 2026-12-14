// Boot: builds the race, the 3D view, the HUD, input and sound, wires the
// race's events to them and starts the loop. It holds no game logic itself.

import { startLoop } from './loop';
import { createRace, type Race, type RaceEvent } from './sim/race';
import { DEMO_CAR_ID, getCar } from './sim/cars';
import { demoTrack } from './sim/tracks/demoTrack';
import { createSceneView, addGround } from './render/scene';
import { addTrackMesh } from './render/trackMesh';
import { addScenery } from './render/scenery/scenery';
import { createCarViews } from './render/cars';
import { createDustPuffs } from './render/particles';
import { createCameraRig } from './render/camera';
import { createHud } from './ui/hud';
import { createIntro } from './ui/intro';
import { createButtons } from './ui/buttons';
import { createInput } from './ui/input';
import { formatLapTime } from './ui/format';
import { createSound } from './audio/sound';

/** A fresh seed per race. Math.random is fine here: the sim only sees the seed. */
const newSeed = () => Math.floor(Math.random() * 2 ** 32);
const newRace = () =>
  createRace({
    seed: newSeed(),
    track: demoTrack,
    playerCar: getCar(DEMO_CAR_ID),
    rivalCar: getCar(DEMO_CAR_ID),
  });

let race: Race = newRace();

const view = createSceneView();
addTrackMesh(view.scene, race.track);
addGround(view.scene);
addScenery(view.scene, race.track);
const cars = createCarViews(view.scene);
const puffs = createDustPuffs(view.scene);
const cameraRig = createCameraRig(view.camera, race.track);

const hud = createHud();
const intro = createIntro();
const sound = createSound();

function cycleCamera(): void {
  hud.setCameraName(cameraRig.cycle());
}

function toggleSound(): void {
  buttons.showMuted(sound.toggleMute());
}

function restart(): void {
  race = newRace();
  input.clear();
  intro.show();
  cameraRig.snap();
}

const buttons = createButtons({
  restart,
  cycleCamera,
  toggleSound() {
    sound.unlock();
    toggleSound();
  },
});

const input = createInput({
  press: () => sound.unlock(),
  cycleCamera,
  toggleSound,
  restart,
});

function handleEvent(event: RaceEvent): void {
  switch (event.type) {
    case 'raceStart':
      intro.hide();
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
        const time = formatLapTime(event.lapTime);
        const label = event.isNewBest && event.lap > 1 ? 'New best ' : 'Lap ';
        hud.showToast(label + time, true);
      }
      break;
    case 'newBest':
      break;
  }
}

addEventListener('resize', () => {
  view.resize();
  cameraRig.snap();
});

startLoop({
  step() {
    for (const event of race.step({ playerThrottle: input.takeThrottleForStep() })) {
      handleEvent(event);
    }
  },
  frame(dt) {
    puffs.update(dt);
    cars.update(race);
    cameraRig.update(dt, race.player);
    const throttleHeld = input.isThrottleHeld();
    hud.update(race, throttleHeld);
    hud.tick(dt);
    sound.updateMotor({
      speed: race.player.speed,
      throttleHeld,
      onTrack: race.player.mode === 'slotted',
    });
    view.render();
  },
});
