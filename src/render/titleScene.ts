// The backdrop behind the menus: Pinewood Park seen from a camera that
// slowly circles the track, with two AI cars lapping it (silently). The
// world and the race are built the first time the backdrop is shown and kept
// for the rest of the visit.

import * as THREE from 'three';
import { aiWantsThrottle, buildSpeedProfile, type SpeedProfile } from '../sim/ai';
import { getCar } from '../sim/cars';
import { createRace, PLAYER_LANE, type Race } from '../sim/race';
import { pinewoodPark } from '../sim/tracks/pinewoodPark';
import { createCarMotion } from './carMotion';
import { createCarView, type CarView } from './cars';
import type { ShadowMode } from './graphics';
import { createDustPuffs, type DustPuffs } from './particles';
import type { View } from './renderer';
import { buildWorld, type World } from './world';

/** Seconds for one full circle. */
const ORBIT_PERIOD = 90;
/** The camera circles this far from the track's center and this high, units. */
const ORBIT_RADIUS = 50;
const ORBIT_HEIGHT = 40;
const FOV = 55;
/**
 * Nothing is ever closer than about 40 units, so a far-off near plane keeps
 * depth precision high and the track's thin layers from flickering.
 */
const CAMERA_NEAR = 5;
/** The two show cars: the M3 in lane 1 (driven by the AI logic) and the 911 in lane 2. */
const SHOW_CARS = { lane1: 'm3', lane2: '911' } as const;
/** Lane 1's driver aims for this share of its speed profile, fraction. */
const LANE_ONE_SKILL = 0.9;
/** Any fixed seed: the show race only needs to look alive. */
const SHOW_SEED = 2024;

export interface TitleScene {
  /** Advances the show race by one SIM_STEP. */
  step(): void;
  /** Draws the show; `stepShare` is how far the frame falls between the last two steps. */
  render(view: View, dt: number, stepShare: number): void;
}

interface Show {
  world: World;
  race: Race;
  profile: SpeedProfile;
  views: CarView[];
  puffs: DustPuffs;
  center: THREE.Vector3;
}

function buildShow(shadows: ShadowMode): Show {
  const lane1Car = getCar(SHOW_CARS.lane1);
  const lane2Car = getCar(SHOW_CARS.lane2);
  const race = createRace({
    seed: SHOW_SEED,
    track: pinewoodPark,
    playerCar: lane1Car,
    rivalCar: lane2Car,
  });
  const world = buildWorld(race.track, shadows);
  const xs = race.track.centerline.map((p) => p.x);
  const zs = race.track.centerline.map((p) => p.z);
  const center = new THREE.Vector3(
    (Math.min(...xs) + Math.max(...xs)) / 2,
    0,
    (Math.min(...zs) + Math.max(...zs)) / 2,
  );
  const ground = race.track.terrain.height;
  const views = [
    createCarView(world.scene, race.player, lane1Car.defaultPaint, shadows, ground),
    ...(race.rival
      ? [createCarView(world.scene, race.rival, lane2Car.defaultPaint, shadows, ground)]
      : []),
  ];
  return {
    world,
    race,
    profile: buildSpeedProfile(race.track.lanes[PLAYER_LANE], lane1Car.physics),
    views,
    puffs: createDustPuffs(world.scene),
    center,
  };
}

export function createTitleScene(): TitleScene {
  let show: Show | null = null;
  let angle = 0;
  const motions = [createCarMotion(), createCarMotion()];
  const camera = new THREE.PerspectiveCamera(FOV, 1, CAMERA_NEAR, 1);

  return {
    step() {
      if (!show) return;
      const { race, profile, puffs } = show;
      const lane = race.track.lanes[PLAYER_LANE];
      motions[0].beforeStep(race.player);
      if (race.rival) motions[1].beforeStep(race.rival);
      const throttle = aiWantsThrottle(race.player, lane, profile, LANE_ONE_SKILL);
      for (const event of race.step({ playerThrottle: throttle })) {
        if (event.type === 'deslot') puffs.spawn(event.x, event.z);
      }
    },
    render(view, dt, stepShare) {
      show ??= buildShow(view.graphics.shadows);
      const { world, race, views, puffs, center } = show;
      views[0].update(motions[0].at(race.player, stepShare));
      if (race.rival) views[1]?.update(motions[1].at(race.rival, stepShare));
      puffs.update(dt);
      world.update(dt);

      const aspect = innerWidth / innerHeight;
      if (camera.aspect !== aspect || camera.far !== world.cameraFar) {
        camera.aspect = aspect;
        camera.far = world.cameraFar;
        camera.updateProjectionMatrix();
      }
      angle += (dt / ORBIT_PERIOD) * Math.PI * 2;
      camera.position.set(
        center.x + Math.cos(angle) * ORBIT_RADIUS,
        ORBIT_HEIGHT,
        center.z + Math.sin(angle) * ORBIT_RADIUS,
      );
      camera.lookAt(center);
      view.render(world.scene, camera);
    },
  };
}
