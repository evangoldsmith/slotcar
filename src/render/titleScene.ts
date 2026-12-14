// The backdrop behind the menus: Pinewood Park seen from a camera that
// slowly circles the track. The world is built the first time it is shown
// and kept for the rest of the visit.

import * as THREE from 'three';
import { buildTrack } from '../sim/track';
import { pinewoodPark } from '../sim/tracks/pinewoodPark';
import type { View } from './renderer';
import { buildWorld, type World } from './world';

/** Seconds for one full circle. */
const ORBIT_PERIOD = 90;
/** The camera circles this far from the track's center and this high, units. */
const ORBIT_RADIUS = 78;
const ORBIT_HEIGHT = 46;

export interface TitleScene {
  render(view: View, dt: number): void;
}

export function createTitleScene(): TitleScene {
  let world: World | null = null;
  let angle = 0;
  const center = new THREE.Vector3();
  return {
    render(view, dt) {
      if (!world) {
        const track = buildTrack(pinewoodPark);
        world = buildWorld(track);
        const xs = track.centerline.map((p) => p.x);
        const zs = track.centerline.map((p) => p.z);
        center.set(
          (Math.min(...xs) + Math.max(...xs)) / 2,
          0,
          (Math.min(...zs) + Math.max(...zs)) / 2,
        );
      }
      angle += (dt / ORBIT_PERIOD) * Math.PI * 2;
      const camera = view.camera;
      if (camera.far !== world.cameraFar) {
        camera.far = world.cameraFar;
        camera.updateProjectionMatrix();
      }
      camera.position.set(
        center.x + Math.cos(angle) * ORBIT_RADIUS,
        ORBIT_HEIGHT,
        center.z + Math.sin(angle) * ORBIT_RADIUS,
      );
      camera.lookAt(center);
      view.render(world.scene);
    },
  };
}
