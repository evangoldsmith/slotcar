// The test drive's ghost: records every lap the player drives, keeps the best
// lap per car (for the whole visit, across car swaps), and replays the car's
// own best lap as a translucent ghost to race against. Until the car has a
// lap, the previous car's best is shown instead (see sim/lapRecords.ts).

import type * as THREE from 'three';
import type { CarState } from '../sim/car';
import type { CarDefinition } from '../sim/carStats';
import type { Floor } from '../sim/floor';
import {
  createGhostReplay,
  createLapRecorder,
  type GhostLap,
  type GhostReplay,
} from '../sim/ghost';
import type { LapRecords } from '../sim/lapRecords';
import type { RaceEvent } from '../sim/race';
import { PLAYER_LANE } from '../sim/race';
import type { Track } from '../sim/track';
import { createCarMotion } from '../render/carMotion';
import { createGhostView, type CarView } from '../render/cars';
import { formatLapTime } from '../ui/format';
import type { PaintStore } from '../ui/paints';

export interface TestDriveGhost {
  attach(scene: THREE.Scene, track: Track): void;
  detach(): void;
  /** Call after every race step. */
  afterStep(throttle: boolean, player: CarState, events: readonly RaceEvent[]): void;
  /** Positions the ghost model; `stepShare` is how far the frame falls between the last two steps. */
  frame(stepShare: number): void;
  /** Back to the grid after a restart. */
  reset(): void;
  /** The current car's best lap this visit, seconds. */
  bestLap(): number | null;
  /** HUD line describing the ghost. */
  label(): string;
  /** Best lap per garage car this visit, for the stat card. */
  bests(): string[];
}

export function createTestDriveGhost(
  car: CarDefinition,
  previousCarId: string | null,
  records: LapRecords,
  paints: PaintStore,
  garageCars: readonly CarDefinition[],
): TestDriveGhost {
  let scene: THREE.Scene | null = null;
  let lane: Track['lanes'][number] | null = null;
  let recorder = createLapRecorder();
  let lap: GhostLap | undefined;
  let floor: Floor | undefined;
  let replay: GhostReplay | null = null;
  let view: CarView | null = null;
  const motion = createCarMotion();

  /** Shows `next` as the ghost, rebuilding the model if the car changed. */
  function useLap(next: GhostLap | undefined): void {
    if (!scene || !lane) return;
    const carChanged = next?.start.definition !== lap?.start.definition;
    lap = next;
    replay = lap ? createGhostReplay(lap, lane, floor) : null;
    if (carChanged || !lap) {
      view?.dispose();
      view = lap ? createGhostView(scene, lap.start, paints.get(lap.start.definition)) : null;
    }
  }

  return {
    attach(targetScene, track) {
      scene = targetScene;
      lane = track.lanes[PLAYER_LANE];
      floor = track.floor;
      useLap(records.ghostFor(car.id, previousCarId));
    },
    detach() {
      view?.dispose();
      view = null;
      scene = null;
    },
    afterStep(throttle, player, events) {
      // Advance the ghost alongside the player first, then restart it if a lap began.
      if (replay) motion.beforeStep(replay.car);
      replay?.step();
      const finished = recorder.afterStep(throttle, player, events);
      if (finished && records.submit(finished)) {
        const best = records.ghostFor(car.id, previousCarId);
        if (best !== lap) useLap(best);
      }
      const lapStarted = events.some(
        (e) => e.type === 'raceStart' || (e.type === 'lapComplete' && e.car === 'player'),
      );
      if (lapStarted) replay?.restart();
    },
    frame(stepShare) {
      if (!view) return;
      const visible = replay?.active ?? false;
      view.setVisible(visible);
      if (visible && replay) view.update(motion.at(replay.car, stepShare));
    },
    reset() {
      recorder = createLapRecorder();
      useLap(records.ghostFor(car.id, previousCarId));
    },
    bestLap() {
      return records.best(car.id)?.lapTime ?? null;
    },
    label() {
      if (!lap) return 'Ghost: drive a lap';
      return `Ghost: ${lap.start.definition.shortName} ${formatLapTime(lap.lapTime)}`;
    },
    bests() {
      return garageCars.map(
        (c) => `${c.shortName} ${formatLapTime(records.best(c.id)?.lapTime ?? null)}`,
      );
    },
  };
}
