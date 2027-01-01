// Boot and screen switching. Loads the save, builds the shared renderer, HUD,
// input, sound, menus and garage, then moves between the title menus, the
// garage and a drive session: a quick race (one player against the AI, or
// two players on one screen) on the track picked in the menu unless
// `?track=` names another, a time trial on a race track's centre slot, or a
// test drive on the demo circuit against your ghost, or a cup (see
// ui/cup/cupFlow.ts), whose four-car races hand their finish back to the cup. Race results and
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
import { createCarPortraits } from './render/carPortrait';
import { createGarageScene } from './render/garageScene';
import { createWorkbenchScene } from './render/workbench/workbenchScene';
import { graphicsProfile } from './render/graphics';
import { createView } from './render/renderer';
import { createTitleScene } from './render/titleScene';
import { createHud } from './ui/hud';
import { createDuoHud } from './ui/duoHud';
import { createGroupHud } from './ui/groupHud';
import { createIntro } from './ui/intro';
import { createLoading } from './ui/loading';
import { createResults, type RaceRewardSummary } from './ui/results';
import { createPause } from './ui/pause';
import { preventTextSelection } from './ui/noSelect';
import { createStartLightsView } from './ui/startLights';
import { createButtons } from './ui/buttons';
import { createGarage } from './ui/garage/garage';
import { createInput, type PlayerCount } from './ui/input';
import { createMenus, type Pick, type QuickRaceChoice, type TimeTrialChoice } from './ui/menus';
import { createPaintStore, samePaint } from './ui/paints';
import { clearSavedData, loadSettings, saveSettings } from './ui/settings';
import { reloadTo, takeReopenedScreen } from './ui/reopen';
import { createDebugTools } from './debug/debugTools';
import { applyDriving, debugAvailable, loadDebugSettings } from './debug/debugSettings';
import { createSound } from './audio/sound';
import { createSession, type Session, type SessionSetup, type Throttles } from './modes/session';
import { peopleEntries, rivalEntries } from './modes/fourCar';
import { createGroupSession, type GroupSessionSetup } from './modes/groupSession';
import { createCupFlow } from './ui/cup/cupFlow';
import { createTestDriveGhost } from './modes/testDriveGhost';
import { createProgress } from './progress/progress';
import { classMedalTimes, classOf, classRival, type CarClassId } from './sim/carClass';
import { MEDALS, PROGRESSION, type MedalTimes } from './progress/progression';
import { loadSave, writeSave } from './save/storage';
import { watchForErrors } from './ui/reportProblem';
import { formatLapTime } from './ui/format';
import { formatCoins, MEDAL_ICONS, MEDAL_NAMES } from './ui/unlocks';

// First, so they can say so if anything below fails.
watchForErrors();
const loading = createLoading();
const settings = loadSettings();
const withDebug = debugAvailable();
const debugSettings = loadDebugSettings(withDebug);
applyDriving(debugSettings);
const view = createView(
  graphicsProfile(settings.graphics, devicePixelRatio || 1, debugSettings.graphics),
);
const hud = createHud();
const intro = createIntro();
const sound = createSound();
const progress = createProgress(loadSave(STARTER_CAR_ID, PROGRESSION.startingCoins), writeSave);
const paints = createPaintStore(progress);
const lapRecords = createLapRecords();
/** Time-trial ghosts per track, for this visit. */
const trialRecords = new Map<string, LapRecords>();
const garageScene = createGarageScene();
const carPortrait = createCarPortraits(view.renderer);
const titleScene = createTitleScene();
const results = createResults({
  raceAgain: () => restart(),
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
const groupHud = createGroupHud();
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

/** Builds a track's race behind the loading screen. */
function loadTrack(picked: TrackDefinition, start: () => void): void {
  loading.during(raceTrackFor(picked).name, start);
}

/** Starts a session, keeping the current camera choice. */
function startSession(setup: Omit<SessionSetup, 'cameraName'>): void {
  const cameraName = session?.cameraName ?? settings.camera;
  session?.dispose();
  menus.hide();
  input.setPlayers(setup.twoPlayer ? 2 : 1);
  session = createSession({ ...setup, cameraName }, deps);
}

/** Starts a four-car session, keeping the current camera choice. */
function startGroupSession(
  setup: Omit<GroupSessionSetup, 'cameraName'>,
  people: PlayerCount,
): void {
  const cameraName = session?.cameraName ?? settings.camera;
  session?.dispose();
  menus.hide();
  input.setPlayers(people);
  session = createGroupSession({ ...setup, cameraName }, { ...deps, groupHud });
}

/** A four-car quick race. It pays and saves nothing. */
function startFourCarRace(choice: QuickRaceChoice): void {
  const player = fitted(choice.players[0]);
  const people = choice.fourCar === 'people';
  const track = raceTrackFor(choice.track);
  const entries = people
    ? peopleEntries(player.car, player.paint)
    : rivalEntries(track, player.car, player.paint, choice.lane, choice.difficulty);
  startGroupSession({ track, player, entries, laps: raceLaps(choice.laps) }, people ? 4 : 1);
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

/** Builds the test track behind the loading screen. */
function loadTestDrive(pick: Pick, build?: Build): void {
  loading.during('Test drive', () => startTestDrive(pick, build));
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
  if (choice.fourCar) {
    startFourCarRace(choice);
    return;
  }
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

function startTimeTrial(choice: TimeTrialChoice): void {
  const track = choice.track;
  const player = fitted(choice.player);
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

function showTitle(): void {
  pause.hide();
  session?.dispose();
  session = null;
  input.setPlayers(1);
  menus.showTitle();
}

const menus = createMenus(GARAGE_CARS, RACE_TRACKS, paints, progress, {
  quickRace: (choice) => loadTrack(choice.track, () => startQuickRace(choice)),
  timeTrial: (choice) => loadTrack(choice.track, () => startTimeTrial(choice)),
  openCups: () => cupFlow.show(),
  openGarage: () => openGarage(),
  openSettings: () => menus.showSettings(settings),
  openDebug: withDebug ? () => debug.open(() => menus.showTitle()) : undefined,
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
    reloadTo('settings');
  },
  resetSavedData() {
    clearSavedData();
    location.reload();
  },
});

const debug = createDebugTools({
  settings: debugSettings,
  graphicsMode: settings.graphics,
  renderer: view.renderer,
  progress,
  carIds: GARAGE_CARS.map((car) => car.id),
  trackIds: RACE_TRACKS.map((track) => track.id),
  showScreen: (build, back) => menus.showScreen(build, back),
  redrawScreen: (build) => menus.redrawScreen(build),
  drivingChanged() {
    // Ghost laps only replay truly with the values they were driven by.
    for (const records of [lapRecords, ...trialRecords.values()]) records.clear();
    session?.drivingChanged();
  },
  restart: () => restart(),
  canRestart: () => session?.canRestart ?? false,
});

const cupFlow = createCupFlow({
  cars: GARAGE_CARS,
  progress,
  fitted: (car) => fitted({ car, paint: paints.get(car) }),
  portrait: ({ car, paint }) => carPortrait(car, paint),
  turntable: {
    setBackdrop: (url) => garageScene.setBackdrop(url),
    showCar: ({ car, paint }) => garageScene.showCar(car, paint, car.build ?? {}),
    turn: (radians) => garageScene.turnBy(radians),
  },
  sound: (name) => sound.ui(name),
  showScreen: (build, back) => menus.showScreen(build, back),
  showTitle,
  openGarage,
  startRace(race) {
    loadTrack(race.track, () =>
      startGroupSession(
        {
          track: raceTrackFor(race.track),
          player: race.player,
          entries: race.entries,
          laps: raceLaps(race.laps),
          onCupFinish: race.finish,
        },
        1,
      ),
    );
  },
  isRacing: (race) => session?.race === race,
  leaveRace() {
    pause.hide();
    session?.dispose();
    session = null;
  },
});

/**
 * The garage opens from the title or a cup's car screen, or from the test
 * track it leads to; a race or time trial has to be left for the menu first.
 * It shows `car` if given, else the one last driven.
 */
function openGarage(car?: CarDefinition): void {
  if (garage.isOpen || (session && session.kind !== 'testDrive')) return;
  input.clear();
  menus.hide();
  const last = session?.player.car ?? lastQuickRace?.players[0].car;
  garage.open(car?.id ?? last?.id ?? STARTER_CAR_ID);
}

/**
 * Leaves the garage: back to the title if it was opened from there, else back
 * to the paused test drive, restarted in the new car if the car, its paint or
 * its parts changed.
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
  if (!unchanged) loadTestDrive({ car, paint: paints.get(car) });
}

const garage = createGarage(GARAGE_CARS, paints, progress, createWorkbenchScene, {
  testDrive(car, build) {
    garage.close();
    input.clear();
    loadTestDrive({ car, paint: paints.get(car) }, build);
  },
  // Race opens the quick race menu with this car picked.
  race(car) {
    garage.close();
    input.clear();
    showTitle();
    menus.showQuickRace(car);
  },
  sound: (name) => sound.ui(name),
  close: closeGarage,
});

const driving = () => session !== null && !garage.isOpen && !menus.isOpen && !pause.isOpen;

const pause = createPause({
  resume() {
    pause.hide();
    input.clear();
  },
  restart() {
    pause.hide();
    restart();
  },
  openMenu() {
    pause.hide();
    showTitle();
  },
  // Over the paused race; Back returns to the pause card.
  openDebug: withDebug ? () => debug.open(() => menus.hide()) : undefined,
});

/** Pauses a race or drive in progress; the results card needs no pause. */
function pauseSession(): void {
  if (driving() && !results.isOpen) {
    input.clear();
    pause.show();
  }
}

// Leaving the tab or locking the phone mid-race pauses it.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseSession();
});

function cycleCamera(): void {
  if (!driving() && !pause.isOpen) return;
  session?.cycleCamera();
  // Time stands still on the pause card, so the new view has to be there at once.
  if (pause.isOpen) session?.snapCamera();
}

function toggleSound(): void {
  buttons.showMuted(sound.toggleMute());
  settings.muted = sound.muted;
  saveSettings(settings);
}

/** Restarts the race or drive; a cup race has to be raced to the end. */
function restart(): void {
  if (!driving() || !session?.canRestart) return;
  session?.restart();
  input.clear();
}

/**
 * Esc: close the garage, step back in the menus, resume from the pause card,
 * pause a race in progress, or leave a finished race for the title.
 */
function back(): void {
  if (garage.isOpen) closeGarage();
  else if (menus.isOpen) menus.back();
  else if (pause.isOpen) pause.hide();
  else if (session && !results.isOpen) pauseSession();
  else if (session) showTitle();
}

const buttons = createButtons({
  openMenu: () => (results.isOpen ? showTitle() : pauseSession()),
  openGarage: () => openGarage(),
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

preventTextSelection();

const input = createInput({
  press: () => sound.unlock(),
  cycleCamera,
  toggleSound,
  restart,
  toggleGarage: () => (garage.isOpen ? closeGarage() : openGarage()),
  back,
});

if (settings.muted) buttons.showMuted(sound.toggleMute());
if (withDebug) {
  // The key left of 1 shows and hides the frame-rate counter, also mid-race.
  addEventListener('keydown', (e) => {
    if (e.code === 'Backquote' && !e.repeat) debug.toggleStats();
  });
}
const reopen = takeReopenedScreen();
if (reopen === 'settings') menus.showSettings(settings);
else if (reopen === 'debug' && withDebug) debug.open(() => menus.showTitle());
else menus.showTitle();

addEventListener('resize', () => {
  view.resize();
  session?.snapCamera();
});

/** Draws whatever is up: the race, the frozen race behind the pause card, the garage, a cup's turntable or the title. */
function drawFrame(dt: number, stepShare: number): void {
  if (session && driving()) {
    const held: Throttles = [
      input.isThrottleHeld(0),
      input.isThrottleHeld(1),
      input.isThrottleHeld(2),
      input.isThrottleHeld(3),
    ];
    session.frame(dt * debug.raceSpeed, held, stepShare);
    return;
  }
  if (session && pause.isOpen) {
    // Keep drawing the race, frozen on its latest step and quiet, behind the pause card.
    session.frame(0, [false, false, false, false], 1, true);
    return;
  }
  sound.updateEngines([]);
  sound.setEcho(false);
  if (garage.isOpen) garage.frame(view.renderer, dt);
  else if (cupFlow.isShowing) {
    // Only the car screen shows anything behind it.
    const stage = cupFlow.stage();
    if (stage) garageScene.render(view.renderer, dt, stage);
  } else titleScene.render(view, dt, stepShare);
}

startLoop({
  step() {
    const pressed = input.takeThrottleForStep(0);
    const others = [
      input.takeThrottleForStep(1),
      input.takeThrottleForStep(2),
      input.takeThrottleForStep(3),
    ] as const;
    if (session && driving()) {
      session.step([debug.throttle(session.autopilot, pressed), ...others]);
    } else if (!garage.isOpen && !cupFlow.isShowing) titleScene.step();
  },
  speed: () => (driving() ? debug.raceSpeed : 1),
  frame(dt, stepShare) {
    debug.frameStart();
    view.adaptResolution(dt);
    drawFrame(dt, debugSettings.smoothMotion ? stepShare : 1);
    loading.frameDrawn();
    debug.frameEnd(driving() ? (session?.race ?? null) : null);
  },
});
