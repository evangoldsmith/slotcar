// Sets up a finished scene's shadows for the graphics mode: redrawn every
// frame, drawn once and kept, or not drawn. Shadows drawn once start out asked
// for by the view the first time it draws the scene (renderer.ts).

import * as THREE from 'three';
import type { ShadowMode } from './graphics';

export function applyShadowMode(scene: THREE.Scene, mode: ShadowMode): void {
  if (mode === 'live') return;
  scene.traverse((object) => {
    if (!(object instanceof THREE.DirectionalLight)) return;
    if (mode === 'off') object.castShadow = false;
    else object.shadow.autoUpdate = false;
  });
}

/** Has every shadow in the scene drawn in the next frame, also those drawn only once. */
export function redrawShadows(scene: THREE.Scene): void {
  scene.traverse((object) => {
    if (object instanceof THREE.DirectionalLight) object.shadow.needsUpdate = true;
  });
}
