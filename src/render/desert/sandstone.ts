// The look of the desert's rock, worked out for every pixel: horizontal
// sandstone beds of uneven thickness that wander a little, ledges that catch
// the light along them, a grainy surface, dark streaks running down the
// walls, and sand lying wherever the rock is flat enough to hold it.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { patchTexture, rockTexture, sandTexture } from '../textures/ground';
import { cachedTextures, css, mixRgb, paintedTexture, rgb, tileNoise } from '../textures/noise';

const keep = cachedTextures();
const BEDS = 1024;

/** Beds from bottom to top along u: their color, and in a second picture how each ledge tilts the light. */
function bedPictures(layers: readonly number[]): { color: THREE.Texture; relief: THREE.Texture } {
  const key = layers.join();
  const random = createRng(503);
  const edges: { at: number; to: number; color: number[]; shade: number }[] = [];
  for (let at = 0, k = 0; at < BEDS; k++) {
    // Mostly thick beds, with thin ones between them.
    const thick = k % 3 === 1 ? 10 + random() * 16 : 38 + random() * 74;
    const base = rgb(layers[Math.floor(random() * layers.length)]);
    const color =
      k % 5 === 2
        ? mixRgb(base, [226, 176, 128], 0.42)
        : k % 7 === 4
          ? mixRgb(base, [96, 44, 34], 0.42)
          : base;
    edges.push({ at, to: Math.min(BEDS, at + thick), color, shade: 0.9 + random() * 0.2 });
    at += thick;
  }
  const color = keep(`beds ${key}`, () =>
    paintedTexture(BEDS, 8, (c, w, h) => {
      const fine = tileNoise(1024, 180, 3, 509);
      for (const bed of edges) {
        for (let x = Math.floor(bed.at); x < bed.to; x++) {
          const t = (x - bed.at) / (bed.to - bed.at);
          // Each bed darkens toward its foot, where the ledge below shades it.
          c.fillStyle = css(bed.color, bed.shade * (0.86 + 0.2 * t) * (0.94 + fine[x] * 0.12));
          c.fillRect(x, 0, 1, h);
        }
        c.fillStyle = 'rgba(52,20,14,0.5)';
        c.fillRect(Math.floor(bed.at), 0, 3, h);
      }
      void w;
    }),
  );
  const relief = keep(`bed relief ${key}`, () =>
    paintedTexture(BEDS, 8, (c, _, h) => {
      for (const bed of edges) {
        for (let x = Math.floor(bed.at); x < bed.to; x++) {
          const t = (x - bed.at) / (bed.to - bed.at);
          // Undercut at the foot, bulging in the middle, rounded off at the top.
          const tilt = t < 0.12 ? -0.8 : Math.max(-0.2, (t - 0.55) * 1.7);
          const v = Math.round(128 + tilt * 110);
          c.fillStyle = `rgb(${v},${v},${v})`;
          c.fillRect(x, 0, 1, h);
        }
      }
    }),
  );
  return { color, relief };
}

export interface SandstoneLook {
  layers: readonly THREE.ColorRepresentation[];
  cap: THREE.ColorRepresentation;
  /** The whole set of beds repeats every this far up, units. */
  beds?: number;
  /** One picture of the grain covers this much, units. */
  grain?: number;
  fog?: boolean;
  /** Hides faces seen from inside, so a camera passing through the rock still sees out. */
  seeThroughInside?: boolean;
}

export function sandstone(look: SandstoneLook): THREE.MeshLambertMaterial {
  const { color, relief } = bedPictures(look.layers.map((c) => new THREE.Color(c).getHex()));
  const beds = look.beds ?? 13;
  const grain = look.grain ?? 5.5;
  const material = new THREE.MeshLambertMaterial({
    side: look.seeThroughInside ? THREE.FrontSide : THREE.DoubleSide,
    shadowSide: THREE.DoubleSide,
    fog: look.fog ?? true,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uBeds: { value: color },
      uRelief: { value: relief },
      uGrain: { value: rockTexture(0x9a9a9a, false) },
      uSand: { value: sandTexture(0xb5905f) },
      uPatches: { value: patchTexture() },
      uCap: { value: new THREE.Color(look.cap) },
      uScale: { value: new THREE.Vector2(1 / beds, 1 / grain) },
    });
    shader.vertexShader =
      'varying vec3 vPlace;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPlace = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;',
      );
    shader.fragmentShader =
      `varying vec3 vPlace;
uniform sampler2D uBeds;
uniform sampler2D uRelief;
uniform sampler2D uGrain;
uniform sampler2D uSand;
uniform sampler2D uPatches;
uniform vec3 uCap;
uniform vec2 uScale;
` +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `vec3 facing = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
vec3 side = pow( abs( facing ), vec3( 4.0 ) );
side /= side.x + side.y + side.z;
vec2 broad = texture2D( uPatches, vPlace.xz * uScale.y * 0.16 ).rg;
float height = vPlace.y + ( broad.r - 0.5 ) * 0.16 / uScale.x;
float bed = height * uScale.x;
vec3 grainX = texture2D( uGrain, vPlace.zy * uScale.y ).rgb;
vec3 grainY = texture2D( uGrain, vPlace.xz * uScale.y ).rgb;
vec3 grainZ = texture2D( uGrain, vPlace.xy * uScale.y ).rgb;
float grain = dot( grainX * side.x + grainY * side.y + grainZ * side.z, vec3( 0.55 ) );
float along = mix( vPlace.x, vPlace.z, step( side.z, side.x ) );
float streak = texture2D( uPatches, vec2( along * uScale.y * 0.42, vPlace.y * uScale.y * 0.045 ) ).g;
vec3 rock = texture2D( uBeds, vec2( bed, 0.5 ) ).rgb * mix( 0.62, 1.3, clamp( grain, 0.0, 1.0 ) );
rock *= mix( 1.0, 0.66, smoothstep( 0.52, 0.72, streak ) * ( 1.0 - side.y ) );
vec3 sand = texture2D( uSand, vPlace.xz * 0.11 ).rgb * mix( vec3( 1.0 ), uCap * 1.25, 0.6 );
float flatness = smoothstep( 0.6, 0.82, facing.y + ( broad.g - 0.5 ) * 0.3 );
rock = mix( vec3( dot( rock, vec3( 0.36, 0.5, 0.14 ) ) ) * vec3( 1.12, 1.0, 0.9 ), rock, 0.84 );
diffuseColor.rgb *= mix( rock, sand, flatness );
float ledge = ( texture2D( uRelief, vec2( bed, 0.5 ) ).r - 0.5 ) * ( 1.0 - side.y );
vec3 upward = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz;
normal = normalize( normal + upward * ledge * 1.1 );`,
      );
  };
  material.customProgramCacheKey = () => 'sandstone';
  return material;
}
