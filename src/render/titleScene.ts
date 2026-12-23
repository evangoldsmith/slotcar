// The backdrop behind the menus: four cars racing around Pinewood Park
// (silently), seen from a camera that follows them while it slowly circles.
// The world and the race are built the first time the backdrop is shown and
// kept for the rest of the visit.

import * as THREE from 'three';
import { createShowRace, type ShowRace } from '../sim/showRace';
import { pinewoodPark } from '../sim/tracks/pinewoodPark';
import { createCarMotion } from './carMotion';
import { createCarView, type CarView } from './cars';
import type { GraphicsProfile } from './graphics';
import { createDustPuffs, type DustPuffs } from './particles';
import type { View } from './renderer';
import { buildWorld, type World } from './world';

/** Seconds for one full circle around the cars. */
const ORBIT_PERIOD = 90;
/** The camera stays this far from the cars along the ground and this high, units. */
const ORBIT_RADIUS = 20;
const ORBIT_HEIGHT = 16;
const FOV = 55;
/** How quickly the camera catches up with the cars, per second: a little slack makes them move on screen. */
const FOLLOW_RATE = 4;
/**
 * Where the cars sit on screen, from -1 (left, bottom) to 1 (right, top). On a
 * wide screen that is the open space left of the logo; a tall one has none, so
 * they pass between the logo and the tiles.
 */
const PLACE_WIDE = { x: -0.7, y: 0.3 };
const PLACE_TALL = { x: 0, y: 0.38 };
/**
 * Nothing is ever closer than this, and a far-off near plane keeps depth
 * precision high and the track's thin layers from flickering.
 */
const CAMERA_NEAR = 5;

export interface TitleScene {
  /** Advances the show race by one SIM_STEP. */
  step(): void;
  /** Draws the show; `stepShare` is how far the frame falls between the last two steps. */
  render(view: View, dt: number, stepShare: number): void;
}

interface Show {
  world: World;
  showRace: ShowRace;
  views: CarView[];
  puffs: DustPuffs;
}

function buildShow(graphics: GraphicsProfile): Show {
  const showRace = createShowRace(pinewoodPark);
  const { track, racers } = showRace.race;
  const world = buildWorld(track, graphics);
  return {
    world,
    showRace,
    views: racers.map(({ car }, lane) =>
      createCarView(world.scene, car, showRace.paints[lane], graphics.shadows, track.floor),
    ),
    puffs: createDustPuffs(world.scene),
  };
}

export function createTitleScene(): TitleScene {
  let show: Show | null = null;
  let angle = 0;
  const motions = [0, 1, 2, 3].map(() => createCarMotion());
  const camera = new THREE.PerspectiveCamera(FOV, 1, CAMERA_NEAR, 1);
  /** The middle of the four cars, and the point trailing it that the camera looks at. */
  const middle = new THREE.Vector3();
  let target: THREE.Vector3 | null = null;

  function aimCamera(dt: number, far: number): void {
    target ??= middle.clone();
    target.lerp(middle, 1 - Math.exp(-FOLLOW_RATE * dt));
    angle += (dt / ORBIT_PERIOD) * Math.PI * 2;
    camera.position.set(
      target.x + Math.cos(angle) * ORBIT_RADIUS,
      target.y + ORBIT_HEIGHT,
      target.z + Math.sin(angle) * ORBIT_RADIUS,
    );
    camera.lookAt(target);
    camera.aspect = innerWidth / innerHeight;
    camera.far = far;
    // Slides the picture sideways, so the cars sit clear of the logo.
    const place = camera.aspect > 1 ? PLACE_WIDE : PLACE_TALL;
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      (-place.x * innerWidth) / 2,
      (place.y * innerHeight) / 2,
      innerWidth,
      innerHeight,
    );
  }

  return {
    step() {
      if (!show) return;
      const { showRace, puffs } = show;
      showRace.race.racers.forEach(({ car }, lane) => motions[lane].beforeStep(car));
      for (const event of showRace.step()) {
        if (event.type === 'deslot') puffs.spawn(event.x, event.z);
      }
    },
    render(view, dt, stepShare) {
      show ??= buildShow(view.graphics);
      const { world, showRace, views, puffs } = show;
      const { racers } = showRace.race;
      middle.set(0, 0, 0);
      racers.forEach(({ car }, lane) => {
        const drawn = motions[lane].at(car, stepShare);
        views[lane].update(drawn);
        const { x, y, z } = drawn.position;
        middle.add(new THREE.Vector3(x, y, z).divideScalar(racers.length));
      });
      puffs.update(dt);
      world.update(dt);
      aimCamera(dt, world.cameraFar);
      view.render(world.scene, camera);
    },
  };
}
