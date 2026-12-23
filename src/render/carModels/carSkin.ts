// The one material a finished car is drawn with. Each point of the car's mesh
// carries its own color, shininess and whether it glows, so paint, glass, trim
// and lamps are all drawn together in a single call. It looks the same as
// drawing each of them with its own material.

import * as THREE from 'three';
import type { PartLook } from './skinBuilder';

/** What a point of the mesh carries besides its color: shininess (0 is matte) and glow (1 is unlit). */
export const FINISH_ATTRIBUTE = 'finish';

/** Text to swap in the material's shaders: what to find, and what to put there. */
const VERTEX_CHANGES: readonly (readonly [string, string])[] = [
  [
    '#include <common>',
    `#include <common>\nattribute vec2 ${FINISH_ATTRIBUTE};\nvarying vec2 vFinish;`,
  ],
  ['#include <color_vertex>', `#include <color_vertex>\nvFinish = ${FINISH_ATTRIBUTE};`],
];
const FRAGMENT_CHANGES: readonly (readonly [string, string])[] = [
  ['#include <common>', '#include <common>\nvarying vec2 vFinish;'],
  [
    '#include <lights_phong_fragment>',
    `#include <lights_phong_fragment>
    material.specularShininess = max(vFinish.x, 1.0);
    if (vFinish.x < 0.5) material.specularColor = vec3(0.0);`,
  ],
  [
    '#include <envmap_fragment>',
    '#include <envmap_fragment>\noutgoingLight = mix(outgoingLight, diffuseColor.rgb, vFinish.y);',
  ],
];

const changed = (shader: string, changes: typeof VERTEX_CHANGES) =>
  changes.reduce((text, [find, put]) => text.replace(find, put), shader);

/** A class, so that copies made with `clone()` (ghosts, tunnel shading) keep the shader changes. */
export class CarSkinMaterial extends THREE.MeshPhongMaterial {
  constructor() {
    super({ vertexColors: true });
  }

  override onBeforeCompile(shader: THREE.Shader): void {
    shader.vertexShader = changed(shader.vertexShader, VERTEX_CHANGES);
    shader.fragmentShader = changed(shader.fragmentShader, FRAGMENT_CHANGES);
  }
}

/** How a plain material looks, or null if it needs to be drawn on its own. */
export function lookOf(material: THREE.Material): PartLook | null {
  const lit =
    material instanceof THREE.MeshPhongMaterial || material instanceof THREE.MeshLambertMaterial;
  if (!lit && !(material instanceof THREE.MeshBasicMaterial)) return null;
  const plain =
    !material.map &&
    !material.transparent &&
    !material.polygonOffset &&
    material.side !== THREE.BackSide;
  if (!plain) return null;
  return {
    color: material.color,
    shininess: material instanceof THREE.MeshPhongMaterial ? material.shininess : 0,
    glow: lit ? 0 : 1,
    flat: lit && material.flatShading,
    twoSided: material.side === THREE.DoubleSide,
  };
}
