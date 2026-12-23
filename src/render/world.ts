// Builds the 3D world for a track: its surroundings (the demo's park, the
// woods, the mountain, the town, the desert, the living room or the theme park) and the track itself, with a bridge where
// it crosses over (and on a street circuit, barriers, sidewalks and the tunnel). Returns
// the scene, how far the camera must see, a step that animates the
// scenery, and a way to free it.

import * as THREE from 'three';
import type { Track } from '../sim/track';
import { addBridge } from './bridge';
import { setDetail } from './detail';
import { disposeObject } from './dispose';
import { addCity, CITY_CAMERA_FAR } from './environments/city';
import { addDesert, DESERT_CAMERA_FAR } from './environments/desert';
import { addFairground, FAIRGROUND_CAMERA_FAR } from './environments/fairground';
import { addLivingRoom, LIVING_ROOM_CAMERA_FAR } from './environments/livingRoom';
import { addMountain, MOUNTAIN_CAMERA_FAR } from './environments/mountain';
import { addParkScenery, addSkyAndLights, PARK_CAMERA_FAR } from './environments/park';
import { addWoods, WOODS_CAMERA_FAR } from './environments/woods';
import { addStreetEdges } from './streetEdges';
import type { GraphicsProfile } from './graphics';
import { applyShadowMode } from './shadows';
import { addTrackMesh } from './trackMesh';
import { addTunnel } from './tunnel';

export interface World {
  readonly scene: THREE.Scene;
  /** Far clipping distance this world needs, units. */
  readonly cameraFar: number;
  /** Moves the living parts of the scenery (fans, flags, the boat). */
  update(dt: number): void;
  dispose(): void;
}

export type WorldGraphics = Pick<GraphicsProfile, 'shadows' | 'detail'>;

export function buildWorld(track: Track, { shadows, detail }: WorldGraphics): World {
  setDetail(detail);
  const scene = new THREE.Scene();
  const definition = track.definition;
  let cameraFar = PARK_CAMERA_FAR;
  let animate: (time: number) => void = () => {};
  if (definition.kind === 'path' && definition.theme === 'woods') {
    animate = addWoods(scene, track, definition.data);
    addTrackMesh(scene, track);
    addBridge(scene, track);
    cameraFar = WOODS_CAMERA_FAR;
  } else if (definition.kind === 'path' && definition.theme === 'mountain') {
    animate = addMountain(scene, track, definition.data);
    addTrackMesh(scene, track);
    addBridge(scene, track);
    cameraFar = MOUNTAIN_CAMERA_FAR;
  } else if (definition.kind === 'path' && definition.theme === 'city') {
    const data = definition.data;
    animate = addCity(scene, track, data);
    addTrackMesh(scene, track);
    addStreetEdges(scene, track, data.barriers, data.sidewalks);
    addTunnel(scene, data, track);
    addBridge(scene, track);
    cameraFar = CITY_CAMERA_FAR;
  } else if (definition.kind === 'path' && definition.theme === 'desert') {
    const data = definition.data;
    animate = addDesert(scene, track, data);
    addTrackMesh(scene, track);
    addBridge(scene, track);
    cameraFar = DESERT_CAMERA_FAR;
  } else if (definition.kind === 'path' && definition.theme === 'living') {
    animate = addLivingRoom(scene, track, definition.data);
    addTrackMesh(scene, track);
    addBridge(scene, track);
    cameraFar = LIVING_ROOM_CAMERA_FAR;
  } else if (definition.kind === 'path' && definition.theme === 'fairground') {
    animate = addFairground(scene, track, definition.data);
    addTrackMesh(scene, track);
    addBridge(scene, track);
    cameraFar = FAIRGROUND_CAMERA_FAR;
  } else {
    // Same build order as the demo.
    addSkyAndLights(scene);
    addTrackMesh(scene, track);
    addParkScenery(scene, track);
  }
  applyShadowMode(scene, shadows);
  let time = 0;
  return {
    scene,
    cameraFar,
    update(dt) {
      time += dt;
      animate(time);
    },
    dispose: () => disposeObject(scene),
  };
}
