// Builds the 3D world for a track: its surroundings (the demo's park or the
// woods) and the track itself, with a bridge where it crosses over. Returns
// the scene, how far the camera must see, and a way to free it.

import * as THREE from 'three';
import type { Track } from '../sim/track';
import { addBridge } from './bridge';
import { disposeObject } from './dispose';
import { addParkScenery, addSkyAndLights, PARK_CAMERA_FAR } from './environments/park';
import { addWoods, WOODS_CAMERA_FAR } from './environments/woods';
import { addTrackMesh } from './trackMesh';

export interface World {
  readonly scene: THREE.Scene;
  /** Far clipping distance this world needs, units. */
  readonly cameraFar: number;
  dispose(): void;
}

export function buildWorld(track: Track): World {
  const scene = new THREE.Scene();
  const definition = track.definition;
  let cameraFar = PARK_CAMERA_FAR;
  if (definition.kind === 'path' && definition.theme === 'woods') {
    addWoods(scene, track, definition.data);
    addTrackMesh(scene, track);
    addBridge(scene, track);
    cameraFar = WOODS_CAMERA_FAR;
  } else {
    // Same build order as the demo.
    addSkyAndLights(scene);
    addTrackMesh(scene, track);
    addParkScenery(scene, track);
  }
  return { scene, cameraFar, dispose: () => disposeObject(scene) };
}
