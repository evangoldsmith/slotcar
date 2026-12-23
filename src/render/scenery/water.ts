// Water that moves: two layers of ripples slide over each other in the
// shader, with glints where they meet and a paler edge near the shore. Laid
// on by world position, so any flat shape works.

import * as THREE from 'three';
import { cachedTextures, paintedTexture, paintPixels, tileNoise } from '../textures/noise';

const keep = cachedTextures();

/** Ripple crests in red, slow swells in green. */
function rippleTexture(): THREE.Texture {
  return keep('ripples', () =>
    paintedTexture(256, 256, (c, w, h) => {
      const a = tileNoise(256, 9, 3, 201);
      const b = tileNoise(256, 9, 3, 207);
      const swell = tileNoise(256, 3, 3, 211);
      paintPixels(c, w, h, (i) => {
        // Bright where two noises cross: a web of fine lines, as on a pool's floor.
        const web = Math.max(0, 1 - Math.abs(a[i] - b[i]) * 9);
        return [web * web * 255, swell[i] * 255, 0];
      });
    }),
  );
}

export interface WaterLook {
  /** Under the lit scale: painted darker than it should look (see textures/ground.ts). */
  color: number;
  deep: number;
  /** One picture of ripples covers this much water, units. */
  tile: number;
  /** Strength of the glints. */
  glint?: number;
}

export interface Water {
  material: THREE.MeshLambertMaterial;
  update(time: number): void;
}

export function createWater(
  look: WaterLook,
  options: THREE.MeshLambertMaterialParameters = {},
): Water {
  const clock = { value: 0 };
  const material = new THREE.MeshLambertMaterial({ color: look.color, ...options });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uRipples: { value: rippleTexture() },
      uTime: clock,
      uTile: { value: 1 / look.tile },
      uDeep: { value: new THREE.Color(look.deep) },
      uGlint: { value: look.glint ?? 0.35 },
    });
    shader.vertexShader =
      'varying vec2 vWater;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWater = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;',
      );
    shader.fragmentShader =
      `varying vec2 vWater;
uniform sampler2D uRipples;
uniform float uTime;
uniform float uTile;
uniform float uGlint;
uniform vec3 uDeep;
` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `vec2 at = vWater * uTile;
vec3 one = texture2D( uRipples, at + vec2( 0.021, 0.013 ) * uTime ).rgb;
vec3 two = texture2D( uRipples, at * 1.37 + 0.4 - vec2( 0.017, 0.022 ) * uTime ).rgb;
float swell = texture2D( uRipples, at * 0.21 + vec2( 0.004, 0.003 ) * uTime ).g;
diffuseColor.rgb = mix( uDeep, diffuseColor.rgb, smoothstep( 0.3, 0.7, swell ) );
diffuseColor.rgb += ( one.r * two.r * 1.4 + ( one.r + two.r ) * 0.12 ) * uGlint;`,
      );
  };
  material.customProgramCacheKey = () => 'water';
  return {
    material,
    update(time) {
      clock.value = time;
    },
  };
}
