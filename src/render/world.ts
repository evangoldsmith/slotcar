// Builds the 3D world for a track: its surroundings (by the track's theme)
// and the track itself. Returns the scene and a way to free it.

import * as THREE from 'three';
import type { Track } from '../sim/track';
import { disposeObject } from './dispose';
import { addParkScenery, addSkyAndLights } from './environments/park';
import { addWorkbench } from './environments/workbench';
import { addTrackMesh } from './trackMesh';

export interface World {
  readonly scene: THREE.Scene;
  dispose(): void;
}

export function buildWorld(track: Track): World {
  const scene = new THREE.Scene();
  if (track.definition.theme === 'park') {
    // Same build order as the demo.
    addSkyAndLights(scene);
    addTrackMesh(scene, track);
    addParkScenery(scene, track);
  } else {
    addWorkbench(scene, track);
    addTrackMesh(scene, track);
  }
  return { scene, dispose: () => disposeObject(scene) };
}
