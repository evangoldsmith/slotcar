// A four-car race's session: the track with four slots, the cars, the camera, and the wiring from race events to HUD, sound and effects.
// One person gets the usual three cameras; four people share the table view.
// A cup race can't be restarted and hands itself to the cup when the player
// finishes, instead of showing the results card.
// It is the four-car counterpart of session.ts and looks the same to main.ts.

import type { CameraName } from '../render/camera';
import { createCameraRig } from '../render/camera';
import { createCarMotion } from '../render/carMotion';
import { createCarView } from '../render/cars';
import { createDustPuffs } from '../render/particles';
import { buildWorld } from '../render/world';
import { engineForModel } from '../audio/engines';
import {
  createGroupRace,
  fourCarTrack,
  runningOrder,
  type GroupRace,
  type GroupRaceEvent,
} from '../sim/groupRace';
import { formatLapTime, formatPlace } from '../ui/format';
import type { GroupHud } from '../ui/groupHud';
import { refreshPhysics, withCurrentPhysics } from '../sim/carStats';
import { groupField } from '../ui/raceField';
import { carInTunnel } from '../sim/tunnel';
import type { TrackDefinition } from '../sim/track';
import type { GroupEntry } from './fourCar';
import type { Entrant, Session, SessionDeps } from './session';

export interface GroupSessionSetup {
  track: TrackDefinition;
  player: Entrant;
  /** In lane order. */
  entries: readonly GroupEntry[];
  laps: number;
  cameraName: CameraName;
  /** A cup race: called once the player is over the line, while the others are still racing. */
  onCupFinish?(race: GroupRace): void;
}

export interface GroupSessionDeps extends SessionDeps {
  groupHud: GroupHud;
}

/** A fresh seed per race. Math.random is fine here: the sim only sees the seed. */
const newSeed = () => Math.floor(Math.random() * 2 ** 32);

export function createGroupSession(setup: GroupSessionSetup, deps: GroupSessionDeps): Session {
  const { view, hud, intro, sound, lights, results, duoHud, groupHud } = deps;
  // Copies, so the debug tools can change how they drive mid-race.
  const entries = setup.entries.map((entry) => ({ ...entry, car: withCurrentPhysics(entry.car) }));
  const people = entries.flatMap(({ driver }, lane) => (driver.type === 'person' ? [lane] : []));
  const everyone = people.length > 1;
  /** The lane the single-player HUD and cameras follow. */
  const mine = people[0];
  const newRace = (): GroupRace =>
    createGroupRace({
      seed: newSeed(),
      track: fourCarTrack(setup.track),
      entrants: entries,
      laps: setup.laps,
      catchUp: !!setup.onCupFinish,
    });

  let race = newRace();
  const { shadows } = view.graphics;
  const world = buildWorld(race.track, view.graphics);
  view.camera.far = world.cameraFar;
  view.camera.updateProjectionMatrix();
  const puffs = createDustPuffs(world.scene);
  const { floor } = race.track;
  const tunnelEcho = setup.track.kind === 'path' && setup.track.data.tunnel?.echo === true;
  const cars = race.racers.map(({ car }, lane) => ({
    view: createCarView(world.scene, car, entries[lane].paint, shadows, floor),
    motion: createCarMotion(),
  }));
  const cameraRig = createCameraRig(
    view.camera,
    race.track,
    everyone ? 'Table view' : setup.cameraName,
  );

  const labels = entries.map(({ name, paint }) => ({ name, color: paint.body }));
  const introKind = everyone ? 'fourPlayer' : 'race';
  document.body.classList.remove('mode-test');
  document.body.classList.toggle('mode-cup', !!setup.onCupFinish);
  duoHud.show(null);
  hud.showCar(null);
  hud.setCameraName(cameraRig.name);
  groupHud.show(entries, everyone);
  intro.show(introKind);

  const isPerson = (lane: number) => people.includes(lane);
  /** Toasts name the player when several people drive. */
  const toastFor = (lane: number, text: string) => (everyone ? `P${lane + 1} ${text}` : text);

  function showResults(): void {
    const order = runningOrder(race.racers);
    const place = order.indexOf(mine) + 1;
    const winner = order[0];
    const { timing, standing } = race.racers[mine];
    sound.ui(everyone || place === 1 ? 'win' : 'lose');
    results.showGroup({
      badge: everyone ? `P${winner + 1}` : formatPlace(place),
      title: everyone
        ? `${entries[winner].name} wins!`
        : place === 1
          ? 'You win!'
          : `You came ${formatPlace(place)}`,
      won: everyone || place === 1,
      rows: order.map((lane) => ({
        name: `${entries[lane].name} · lane ${lane + 1}`,
        time: race.racers[lane].standing.finishTime ?? 0,
        you: !everyone && lane === mine,
      })),
      // Best laps show whether a lane is quicker than the others.
      tiles: everyone
        ? race.racers.map((racer, lane) => ({
            label: `P${lane + 1} best lap`,
            value: formatLapTime(racer.timing.cars.player.bestLap),
          }))
        : [
            { label: 'Best lap', value: formatLapTime(timing.cars.player.bestLap) },
            { label: 'Clean laps', value: `${standing.cleanLaps}/${race.laps}` },
            { label: 'Offs', value: String(timing.cars.player.deslots) },
          ],
    });
  }

  function handleEvent(event: GroupRaceEvent): void {
    switch (event.type) {
      case 'raceStart':
        intro.hide();
        sound.beep(true);
        break;
      case 'startLight':
        sound.beep(false);
        break;
      case 'jumpStart':
        hud.showToast(toastFor(event.racer, `Jump start! +${event.penalty} s`), true);
        break;
      case 'deslot':
        puffs.spawn(event.x, event.z);
        sound.crash();
        if (isPerson(event.racer)) hud.showToast(toastFor(event.racer, 'OFF!'));
        break;
      case 'respawn':
        if (isPerson(event.racer)) hud.showToast(toastFor(event.racer, 'Back on!'), true);
        break;
      case 'lapComplete':
        if (!isPerson(event.racer)) break;
        if (event.lap === race.laps - 1) {
          hud.showToast(toastFor(event.racer, 'Final lap!'));
          sound.ui('finalLap');
        } else if (event.lap < race.laps) {
          hud.showToast(toastFor(event.racer, 'Lap ' + formatLapTime(event.lapTime)), true);
        }
        break;
      case 'finish':
        if (!isPerson(event.racer)) break;
        hud.showToast(toastFor(event.racer, 'Finish!'));
        setup.onCupFinish?.(race);
        break;
      case 'raceOver':
        if (!setup.onCupFinish) showResults();
        break;
    }
  }

  return {
    kind: 'fourCar',
    player: setup.player,
    get race() {
      return race;
    },
    get autopilot() {
      return { lights: race.lights, player: race.racers[mine].car, track: race.track };
    },
    get cameraName() {
      return everyone ? setup.cameraName : cameraRig.name;
    },
    twoPlayer: false,
    canRestart: !setup.onCupFinish,
    step(throttles) {
      race.racers.forEach(({ car }, lane) => cars[lane].motion.beforeStep(car));
      // Player 1 drives the first person's lane, and so on.
      const byLane = race.racers.map((_, lane) => throttles[people.indexOf(lane)] ?? false);
      for (const event of race.step(byLane)) handleEvent(event);
    },
    frame(dt, held, stepShare, paused = false) {
      puffs.update(dt);
      world.update(dt);
      const drawn = race.racers.map(({ car }, lane) => cars[lane].motion.at(car, stepShare));
      drawn.forEach((car, lane) => {
        cars[lane].view.update(car);
        cars[lane].view.shade(carInTunnel(race.track, car), dt);
      });
      if (race.lights.phase === 'lights') intro.hide();
      const player = race.racers[mine];
      lights.update(race.lights, player.timing.clock);
      // Four people share a view that keeps every car in frame; one person's follows their own.
      const others = everyone ? drawn.filter((_, lane) => lane !== mine) : [];
      cameraRig.update(dt, drawn[mine], others);
      groupHud.update(race, held);
      hud.update(
        {
          track: race.track,
          player: player.car,
          timing: player.timing,
          laps: race.laps,
          standings: { player: player.standing, rival: player.standing },
        },
        held[0],
        player.timing.cars.player.bestLap,
        groupField(race.racers, mine, labels),
      );
      hud.tick(dt);
      sound.updateEngines(
        (paused ? [] : people).map((lane) => {
          const { car } = race.racers[lane];
          return {
            engine: engineForModel(car.definition.model),
            speed: car.speed,
            throttle: car.throttle,
            onTrack: car.mode === 'slotted',
          };
        }),
      );
      sound.setEcho(
        tunnelEcho && people.some((lane) => carInTunnel(race.track, race.racers[lane].car)),
      );
      view.render(world.scene);
    },
    restart() {
      race = newRace();
      results.hide();
      intro.show(introKind);
      cameraRig.snap();
    },
    drivingChanged() {
      for (const { car } of entries) refreshPhysics(car);
    },
    cycleCamera() {
      // The table view is the only one that shows all four people's cars.
      if (everyone) return cameraRig.name;
      const name = cameraRig.cycle();
      hud.setCameraName(name);
      return name;
    },
    snapCamera: () => cameraRig.snap(),
    dispose() {
      results.hide();
      groupHud.show(null);
      lights.update(null, 0);
      for (const car of cars) car.view.dispose();
      world.dispose();
    },
  };
}
