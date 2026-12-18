// Boot and screen switching. Loads the save, builds the shared renderer, HUD,
// input, sound, menus and garage, then moves between the title menus, the
// garage and a drive session: a quick race (one player against the AI, or
// two players on one screen) on the track picked in the menu unless
// `?track=` names another, a time trial on a race track's centre slot, or a
// test drive on the demo circuit against your ghost. Race results and
// time-trial laps are handed to the progress store, which pays coins and
// opens tracks. It holds no game logic itself.

import type { Difficulty } from './sim/ai';
import { startLoop } from './loop';
import { DEMO_CAR_ID, GARAGE_CARS, getCar, STARTER_CAR_ID } from './sim/cars';
import type { Build, CarDefinition } from './sim/carStats';
import { carWithBuild, sameBuild } from './sim/parts';
import { createLapRecords, type LapRecords } from './sim/lapRecords';
import type { RacerId } from './sim/timing';
import type { Race } from './sim/race';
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
import { createResults, type RaceRewardSummary } from './ui/results';
import { createStartLightsView } from './ui/startLights';
import { createButtons } from './ui/buttons';
import { createGarage } from './ui/garage';
import { createInput } from './ui/input';
import { createMenus, type Pick, type QuickRaceChoice, type TimeTrialChoice } from './ui/menus';
import { createPaintStore, samePaint } from './ui/paints';
import { clearSavedData, loadSettings, saveSettings } from './ui/settings';
import { createSound } from './audio/sound';
import { createSession, type Session, type SessionSetup } from './modes/session';
import { createTestDriveGhost } from './modes/testDriveGhost';
import { createProgress } from './progress/progress';
import { classMedalTimes, classOf, classRival, type CarClassId } from './sim/carClass';
import { MEDALS, PROGRESSION, type MedalTimes } from './progress/progression';
import { loadSave, writeSave } from './save/storage';
import { formatLapTime } from './ui/format';
import { formatCoins, MEDAL_ICONS, MEDAL_NAMES } from './ui/unlocks';

const view = createView();
const hud = createHud();
const intro = createIntro();
const sound = createSound();
const progress = createProgress(loadSave(STARTER_CAR_ID, PROGRESSION.startingCoins), writeSave);
const paints = createPaintStore(progress);
const lapRecords = createLapRecords();
/** Time-trial ghosts per track, for this visit. */
const trialRecords = new Map<string, LapRecords>();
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
  sound: (name) => sound.ui(name),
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
  return trackOverride ? findTrack(trackOverride) : picked;
}

/** Laps for a race: `?laps=` if given, else the choice. */
function raceLaps(chosen: number): number {
  return lapsOverride >= 1 && lapsOverride <= 10 ? lapsOverride : chosen;
}

/** The track with one slot down its centre, for time trials. */
function centreSlotTrack(track: TrackDefinition): TrackDefinition {
  return { ...track, laneOffsets: [0] };
}

/** The last car driven on the test track, and the one before it (whose best lap is the ghost). */
let lastTestCarId: string | null = null;
let previousTestCarId: string | null = null;
/** Null while the menus are up. */
let session: Session | null = null;
/** The last quick race, so the garage's Race button and restarts can repeat it. */
let lastQuickRace: QuickRaceChoice | null = null;

/**
 * The pick with its car's parts fitted: the saved build, or `build` (the
 * garage's preview on the test track).
 */
function fitted(pick: Pick, build: Build = progress.build(pick.car)): Pick {
  const stock = GARAGE_CARS.find((car) => car.id === pick.car.id);
  return stock ? { car: carWithBuild(stock, build), paint: pick.paint } : pick;
}

/** Starts a session, keeping the current camera choice. */
function startSession(setup: Omit<SessionSetup, 'cameraName'>): void {
  const cameraName = session?.cameraName ?? settings.camera;
  session?.dispose();
  menus.hide();
  input.setTwoPlayer(!!setup.twoPlayer);
  session = createSession({ ...setup, cameraName }, deps);
}

function startTestDrive(pick: Pick, build?: Build): void {
  const player = fitted(pick, build);
  if (lastTestCarId && lastTestCarId !== player.car.id) previousTestCarId = lastTestCarId;
  lastTestCarId = player.car.id;
  startSession({
    kind: 'testDrive',
    track: demoTrack,
    player,
    rival: null,
    ghost: createTestDriveGhost(player.car, previousTestCarId, lapRecords, paints, GARAGE_CARS),
  });
}

/** Pays a finished one-player race; returns the coins and highlights for the results card. */
function payRace(
  trackId: string,
  difficulty: Difficulty,
  carClass: CarClassId,
  race: Race,
  order: readonly RacerId[],
): RaceRewardSummary {
  const won = order[0] === 'player';
  const cleanLaps = race.standings.player.cleanLaps;
  const bestLap = race.timing.cars.player.bestLap;
  const reward = progress.recordRace(trackId, { won, cleanLaps, difficulty, carClass, bestLap });
  const banners: string[] = [];
  if (reward.newBestLap) banners.push(`New best lap: ${formatLapTime(bestLap)}!`);
  for (const id of reward.openedClasses) banners.push(`Class ${id} cars can now be bought!`);
  if (reward.stageWin) {
    const stage = progress.stage(carClass);
    banners.push(`Class ${carClass} stage: ${stage.won.length} of ${stage.tracks.length} won`);
  }
  for (const id of reward.openedTracks) {
    banners.push(`New track open: ${RACE_TRACKS.find((t) => t.id === id)?.name ?? id}!`);
  }
  return { coins: reward.coins, balance: progress.coins, banners };
}

function startQuickRace(choice: QuickRaceChoice): void {
  lastQuickRace = choice;
  const first = fitted(choice.players[0]);
  const second = choice.players[1] && fitted(choice.players[1]);
  const track = raceTrackFor(choice.track);
  // The rival drives the pace car of the player's class.
  const carClass = classOf(first.car);
  const rival = classRival(rivalCar, carClass, track.id);
  startSession({
    kind: 'race',
    track,
    player: first,
    rival: choice.twoPlayer && second ? second : { car: rival, paint: rival.defaultPaint },
    twoPlayer: choice.twoPlayer,
    difficulty: choice.difficulty,
    laps: raceLaps(choice.laps),
    lane: choice.lane,
    // Two-player races pay nothing.
    onRaceOver: choice.twoPlayer
      ? undefined
      : (race, order) => payRace(track.id, choice.difficulty, carClass.id, race, order),
  });
}

/** Medal targets as one line, e.g. "🥇 0:15.50 · 🥈 0:16.20 · 🥉 0:17.30". */
function targetsLine(times: MedalTimes): string {
  return [...MEDALS]
    .reverse()
    .map((medal) => `${MEDAL_ICONS[medal]} ${formatLapTime(times[medal])}`)
    .join(' · ');
}

/** The last time trial's track, so a car swap in the garage can return to it. */
let lastTrialTrack: TrackDefinition | null = null;

function startTimeTrial(choice: TimeTrialChoice): void {
  const track = choice.track;
  const player = fitted(choice.player);
  lastTrialTrack = track;
  // Medal times scale to the class of the player's car.
  const times =
    track.kind === 'path' && track.data.timeTrial
      ? classMedalTimes(track.data.timeTrial, track.id, classOf(player.car))
      : null;
  let records = trialRecords.get(track.id);
  if (!records) {
    records = createLapRecords();
    trialRecords.set(track.id, records);
  }
  startSession({
    kind: 'timeTrial',
    track: centreSlotTrack(track),
    player,
    rival: null,
    ghost: createTestDriveGhost(player.car, null, records, paints, GARAGE_CARS),
    timeTrial: {
      targets: times ? targetsLine(times) : '',
      info() {
        const held = progress.medal(track.id);
        if (!times) return 'Time trial';
        const next = MEDALS.find((m) => !held || MEDALS.indexOf(m) > MEDALS.indexOf(held));
        return next
          ? `${MEDAL_NAMES[next]} ${formatLapTime(times[next])}`
          : `${MEDAL_ICONS.gold} Gold won`;
      },
      best: () => progress.trialBest(track.id),
      lap(lapTime) {
        if (!times) return null;
        const reward = progress.recordTrialLap(
          track.id,
          player.car.id,
          lapTime,
          times,
          player.car.build,
        );
        const top = reward.medals[reward.medals.length - 1];
        if (!top) return null;
        return {
          medal: top,
          toast: `${MEDAL_ICONS[top]} ${MEDAL_NAMES[top]}! +${formatCoins(reward.coins)}`,
        };
      },
    },
  });
}

/** A one-player race with this car (from the garage). */
function raceWith(car: CarDefinition): void {
  const track =
    lastQuickRace && progress.isTrackOpen(lastQuickRace.track.id)
      ? lastQuickRace.track
      : pinewoodPark;
  startQuickRace({
    twoPlayer: false,
    track,
    players: [{ car, paint: paints.get(car) }],
    difficulty: lastQuickRace?.difficulty ?? 'normal',
    laps: lastQuickRace?.laps ?? track.laps,
    lane: lastQuickRace?.lane ?? 0,
  });
}

function showTitle(): void {
  session?.dispose();
  session = null;
  input.setTwoPlayer(false);
  menus.showTitle();
}

const menus = createMenus(GARAGE_CARS, RACE_TRACKS, paints, progress, {
  quickRace: startQuickRace,
  timeTrial: startTimeTrial,
  openGarage,
  openSettings: () => menus.showSettings(settings),
  isMuted: () => sound.muted,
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
    car.id === session.player.car.id &&
    samePaint(paints.get(car), session.player.paint) &&
    sameBuild(progress.build(car), session.player.car.build ?? {});
  if (unchanged) return;
  if (session.kind === 'race' && progress.ownsCar(car) && !session.twoPlayer) raceWith(car);
  else if (session.kind === 'timeTrial' && progress.ownsCar(car) && lastTrialTrack) {
    startTimeTrial({ track: lastTrialTrack, player: { car, paint: paints.get(car) } });
  } else startTestDrive({ car, paint: paints.get(car) });
}

const garage = createGarage(GARAGE_CARS, paints, progress, {
  preview: (car, paint, build) => garageScene.showCar(car, paint, build),
  turn: (radians) => garageScene.turnBy(radians),
  testDrive(car, build) {
    garage.close();
    input.clear();
    startTestDrive({ car, paint: paints.get(car) }, build);
  },
  race(car) {
    garage.close();
    input.clear();
    raceWith(car);
  },
  sound: (name) => sound.ui(name),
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

// Every menu button, tab and choice clicks. The capture phase hears clicks the
// garage stops; the sound waits a tick so a button that plays its own sound
// (fitting a part, buying a car) goes first and the click stays quiet.
document.addEventListener(
  'click',
  (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target?.closest('button, [role="tab"], [role="radio"]')) return;
    sound.unlock();
    setTimeout(() => sound.ui('click'), 0);
  },
  { capture: true },
);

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
