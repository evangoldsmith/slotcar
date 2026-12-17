// Boot and screen switching. Builds the shared renderer, HUD, input, sound,
// menus and garage, then moves between the title menus, the garage and a
// drive session: a quick race (one player against the AI, or two players on
// one screen) on the track picked in the menu unless `?track=` names another, or a
// test drive on the demo circuit against your ghost. It holds no game logic
// itself.

import type { Difficulty } from './sim/ai';
import { startLoop } from './loop';
import { DEMO_CAR_ID, GARAGE_CARS, getCar, STARTER_CAR_ID } from './sim/cars';
import type { CarDefinition } from './sim/carStats';
import { createLapRecords } from './sim/lapRecords';
import type { TrackDefinition } from './sim/track';
import { demoTrack } from './sim/tracks/demoTrack';
import { findTrack, RACE_TRACKS } from './sim/tracks';
import { pinewoodPark } from './sim/tracks/pinewoodPark';
import { createGarageScene } from './render/garageScene';
import { createView } from './render/renderer';
import { createTitleScene } from './render/titleScene';
import { createHud } from './ui/hud';
import { createDuoHud } from './ui/duoHud';
import { createIntro } from './ui/intro';
import { createResults } from './ui/results';
import { createStartLightsView } from './ui/startLights';
import { createButtons } from './ui/buttons';
import { createGarage, isCarUnlocked } from './ui/garage';
import { createInput } from './ui/input';
import { createMenus, type Pick, type QuickRaceChoice } from './ui/menus';
import { createPaintStore, samePaint } from './ui/paints';
import { clearSavedData, loadSettings, saveSettings } from './ui/settings';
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
const titleScene = createTitleScene();
const settings = loadSettings();
view.setAdaptiveResolution(settings.graphics === 'performance');
const results = createResults({
  raceAgain: () => restart(),
  openGarage() {
    // Leave the finished race behind: back from the garage is a fresh grid.
    restart();
    openGarage();
  },
  openMenu: () => showTitle(),
});
const deps = {
  view,
  hud,
  intro,
  sound,
  lights: createStartLightsView(),
  results,
  duoHud: createDuoHud(),
};
const rivalCar = getCar(DEMO_CAR_ID);
const params = new URLSearchParams(location.search);
/** `?laps=` shortens or lengthens races (1 to 10), mainly for testing. */
const lapsOverride = Math.round(Number(params.get('laps')));
/** `?track=` races on another track instead of the one picked in the menu. */
const trackOverride = params.get('track');

function raceTrackFor(picked: TrackDefinition): TrackDefinition {
  const track = trackOverride ? findTrack(trackOverride) : picked;
  return lapsOverride >= 1 && lapsOverride <= 10 ? { ...track, laps: lapsOverride } : track;
}

/** The last car driven on the test track, and the one before it (whose best lap is the ghost). */
let lastTestCarId: string | null = null;
let previousTestCarId: string | null = null;
/** Null while the menus are up. */
let session: Session | null = null;
/** The last quick race, so the garage's Race button and restarts can repeat it. */
let lastQuickRace: QuickRaceChoice | null = null;

function startSession(
  kind: SessionKind,
  players: readonly Pick[],
  twoPlayer = false,
  difficulty: Difficulty = 'normal',
  raceTrack: TrackDefinition = pinewoodPark,
): void {
  const cameraName = session?.cameraName ?? settings.camera;
  session?.dispose();
  const [first, second] = players;
  if (kind === 'testDrive') {
    if (lastTestCarId && lastTestCarId !== first.car.id) previousTestCarId = lastTestCarId;
    lastTestCarId = first.car.id;
  }
  const rival =
    kind !== 'race'
      ? null
      : twoPlayer && second
        ? second
        : { car: rivalCar, paint: rivalCar.defaultPaint };
  menus.hide();
  input.setTwoPlayer(twoPlayer);
  session = createSession(
    {
      kind,
      track: kind === 'race' ? raceTrackFor(raceTrack) : demoTrack,
      player: first,
      rival,
      cameraName,
      twoPlayer,
      difficulty,
      ghost:
        kind === 'testDrive'
          ? createTestDriveGhost(first.car, previousTestCarId, lapRecords, paints, GARAGE_CARS)
          : undefined,
    },
    deps,
  );
}

function startQuickRace(choice: QuickRaceChoice): void {
  lastQuickRace = choice;
  startSession('race', choice.players, choice.twoPlayer, choice.difficulty, choice.track);
}

/** A one-player race with this car (from the garage). */
function raceWith(car: CarDefinition): void {
  startQuickRace({
    twoPlayer: false,
    track: lastQuickRace?.track ?? pinewoodPark,
    players: [{ car, paint: paints.get(car) }],
    difficulty: lastQuickRace?.difficulty ?? 'normal',
  });
}

function showTitle(): void {
  session?.dispose();
  session = null;
  input.setTwoPlayer(false);
  menus.showTitle();
}

const menus = createMenus(GARAGE_CARS, RACE_TRACKS, paints, {
  quickRace: startQuickRace,
  openGarage,
  openSettings: () => menus.showSettings(settings),
  setMuted(muted) {
    if (sound.muted !== muted) buttons.showMuted(sound.toggleMute());
    settings.muted = muted;
    saveSettings(settings);
  },
  setCamera(camera) {
    settings.camera = camera;
    saveSettings(settings);
  },
  setGraphics(mode) {
    settings.graphics = mode;
    saveSettings(settings);
    view.setAdaptiveResolution(mode === 'performance');
  },
  resetSavedData() {
    clearSavedData();
    location.reload();
  },
});

function openGarage(): void {
  if (garage.isOpen) return;
  input.clear();
  menus.hide();
  garage.open(session?.player.car.id ?? lastQuickRace?.players[0].car.id ?? STARTER_CAR_ID);
}

/**
 * Leaves the garage: back to the title if it was opened from there, else back
 * to the paused session unless the car or its paint changed.
 */
function closeGarage(): void {
  if (!garage.isOpen) return;
  garage.close();
  input.clear();
  if (!session) {
    menus.showTitle();
    return;
  }
  const car = garage.selected;
  const unchanged =
    car.id === session.player.car.id && samePaint(paints.get(car), session.player.paint);
  if (unchanged) return;
  if (session.kind === 'race' && isCarUnlocked(car) && !session.twoPlayer) raceWith(car);
  else startSession('testDrive', [{ car, paint: paints.get(car) }]);
}

const garage = createGarage(GARAGE_CARS, paints, {
  preview: (car, paint) => garageScene.showCar(car, paint),
  testDrive(car) {
    garage.close();
    input.clear();
    startSession('testDrive', [{ car, paint: paints.get(car) }]);
  },
  race(car) {
    garage.close();
    input.clear();
    raceWith(car);
  },
  close: closeGarage,
});

const driving = () => session !== null && !garage.isOpen && !menus.isOpen;

function cycleCamera(): void {
  if (driving()) session?.cycleCamera();
}

function toggleSound(): void {
  buttons.showMuted(sound.toggleMute());
  settings.muted = sound.muted;
  saveSettings(settings);
}

function restart(): void {
  if (!driving()) return;
  session?.restart();
  input.clear();
}

/** Esc: close the garage, step back in the menus, or leave a race for the title. */
function back(): void {
  if (garage.isOpen) closeGarage();
  else if (menus.isOpen) menus.back();
  else if (session) showTitle();
}

const buttons = createButtons({
  openMenu: showTitle,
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
  back,
});

if (settings.muted) buttons.showMuted(sound.toggleMute());
menus.showTitle();

addEventListener('resize', () => {
  view.resize();
  session?.snapCamera();
});

startLoop({
  step() {
    const throttles = [input.takeThrottleForStep(0), input.takeThrottleForStep(1)] as const;
    if (driving()) session?.step(throttles);
    else if (!garage.isOpen) titleScene.step();
  },
  frame(dt) {
    view.adaptResolution(dt);
    if (session && driving()) {
      session.frame(dt, [input.isThrottleHeld(0), input.isThrottleHeld(1)]);
      return;
    }
    sound.updateEngines([]);
    sound.setEcho(false);
    if (garage.isOpen) garageScene.render(view.renderer, dt, garage.freeArea());
    else titleScene.render(view, dt);
  },
});
