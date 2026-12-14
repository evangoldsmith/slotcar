// Boot and screen switching. Builds the shared renderer, HUD, input, sound
// and garage, then moves between the garage and a drive session (a race,
// on Pinewood Park unless `?track=` names another track, or a test drive on
// the demo circuit against your ghost). It holds no game logic itself.

import { startLoop } from './loop';
import { DEMO_CAR_ID, GARAGE_CARS, getCar, STARTER_CAR_ID } from './sim/cars';
import type { CarDefinition } from './sim/carStats';
import { createLapRecords } from './sim/lapRecords';
import { demoTrack } from './sim/tracks/demoTrack';
import { findTrack } from './sim/tracks';
import { CAMERA_NAMES, type CameraName } from './render/camera';
import { createGarageScene } from './render/garageScene';
import { createView } from './render/renderer';
import { createHud } from './ui/hud';
import { createIntro } from './ui/intro';
import { createResults } from './ui/results';
import { createStartLightsView } from './ui/startLights';
import { createButtons } from './ui/buttons';
import { createGarage, isCarUnlocked } from './ui/garage';
import { createInput } from './ui/input';
import { createPaintStore, samePaint } from './ui/paints';
import { createSound } from './audio/sound';
import { createSession, type Session, type SessionKind } from './modes/session';
import { createTestDriveGhost } from './modes/testDriveGhost';

const view = createView();
const hud = createHud();
const intro = createIntro();
const sound = createSound();
const paints = createPaintStore();
const lapRecords = createLapRecords();
const garageScene = createGarageScene();
const results = createResults({
  raceAgain: () => restart(),
  openGarage() {
    // Leave the finished race behind: back from the garage is a fresh grid.
    restart();
    openGarage();
  },
});
const deps = { view, hud, intro, sound, lights: createStartLightsView(), results };
const rivalCar = getCar(DEMO_CAR_ID);
const params = new URLSearchParams(location.search);
/** `?laps=` shortens or lengthens races (1 to 10), mainly for testing. */
const lapsOverride = Math.round(Number(params.get('laps')));
const pickedTrack = findTrack(params.get('track'));
const raceTrack =
  lapsOverride >= 1 && lapsOverride <= 10 ? { ...pickedTrack, laps: lapsOverride } : pickedTrack;

/** The last car driven on the test track, and the one before it (whose best lap is the ghost). */
let lastTestCarId: string | null = null;
let previousTestCarId: string | null = null;

function startSession(
  kind: SessionKind,
  car: CarDefinition,
  cameraName: CameraName = CAMERA_NAMES[0],
): Session {
  if (kind === 'testDrive') {
    if (lastTestCarId && lastTestCarId !== car.id) previousTestCarId = lastTestCarId;
    lastTestCarId = car.id;
  }
  return createSession(
    {
      kind,
      track: kind === 'race' ? raceTrack : demoTrack,
      player: { car, paint: paints.get(car) },
      rival: kind === 'race' ? { car: rivalCar, paint: rivalCar.defaultPaint } : null,
      cameraName,
      ghost:
        kind === 'testDrive'
          ? createTestDriveGhost(car, previousTestCarId, lapRecords, paints, GARAGE_CARS)
          : undefined,
    },
    deps,
  );
}

let session = startSession('race', getCar(STARTER_CAR_ID));

function switchSession(kind: SessionKind, car: CarDefinition): void {
  const cameraName = session.cameraName;
  session.dispose();
  session = startSession(kind, car, cameraName);
}

function openGarage(): void {
  if (garage.isOpen) return;
  input.clear();
  garage.open(session.player.car.id);
}

/** Leaves the garage. Goes back to the paused session unless the car or its paint changed. */
function closeGarage(): void {
  if (!garage.isOpen) return;
  garage.close();
  input.clear();
  const car = garage.selected;
  const unchanged =
    car.id === session.player.car.id && samePaint(paints.get(car), session.player.paint);
  if (unchanged) return;
  const kind = session.kind === 'race' && !isCarUnlocked(car) ? 'testDrive' : session.kind;
  switchSession(kind, car);
}

const garage = createGarage(GARAGE_CARS, paints, {
  preview: (car, paint) => garageScene.showCar(car, paint),
  testDrive(car) {
    garage.close();
    input.clear();
    switchSession('testDrive', car);
  },
  race(car) {
    garage.close();
    input.clear();
    switchSession('race', car);
  },
  close: closeGarage,
});

const driving = () => !garage.isOpen;

function cycleCamera(): void {
  if (driving()) session.cycleCamera();
}

function toggleSound(): void {
  buttons.showMuted(sound.toggleMute());
}

function restart(): void {
  if (!driving()) return;
  session.restart();
  input.clear();
}

const buttons = createButtons({
  openGarage,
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
  toggleGarage: () => (garage.isOpen ? closeGarage() : openGarage()),
  back: closeGarage,
});

addEventListener('resize', () => {
  view.resize();
  session.snapCamera();
});

startLoop({
  step() {
    const throttle = input.takeThrottleForStep();
    if (driving()) session.step(throttle);
  },
  frame(dt) {
    if (driving()) {
      session.frame(dt, input.isThrottleHeld());
    } else {
      sound.updateMotor({ speed: 0, throttleHeld: false, onTrack: false });
      garageScene.render(view.renderer, dt, garage.freeArea());
    }
  },
});
