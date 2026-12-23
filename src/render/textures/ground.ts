// Ground you can see the grain of: grass with blades and clover, rippled
// sand, bare rock, snow and town paving. Each is a small picture that tiles;
// groundMaterial lays it over any surface by world position, breaks up the
// repeats with a second, larger copy, and adds broad lighter and darker
// patches so a field never looks like one flat color.
//
// Upward faces are lit to about 1.4 times their color, so these are painted
// darker than they should look.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { byDetail } from '../detail';
import {
  cachedTextures,
  css,
  mixRgb,
  paintedTexture,
  paintPixels,
  rgb,
  tileNoise,
  wrapped,
} from './noise';

const keep = cachedTextures();
const SIZE = 512;

/** Short grass: `base` is its middle green. */
export function grassTexture(base: number, clover = true): THREE.Texture {
  return keep(`grass ${base} ${clover}`, () =>
    paintedTexture(SIZE, SIZE, (c, w, h) => {
      const green = rgb(base);
      const warm = mixRgb(green, [176, 176, 70], 0.32);
      const cool = mixRgb(green, [38, 96, 52], 0.42);
      const broad = tileNoise(SIZE, 5, 4, 61);
      const fine = tileNoise(SIZE, 48, 3, 67);
      paintPixels(c, w, h, (i) => {
        const t = broad[i];
        const color =
          t > 0.5 ? mixRgb(green, warm, (t - 0.5) * 2.4) : mixRgb(green, cool, (0.5 - t) * 2.4);
        const shade = 0.8 + fine[i] * 0.4;
        return color.map((v) => v * shade);
      });
      const random = createRng(71);
      c.lineCap = 'round';
      for (let i = 0; i < 5200; i++) {
        const x = random() * w;
        const y = random() * h;
        const lean = (random() - 0.5) * 7;
        const length = 5 + random() * 9;
        const tone = random();
        const color = tone < 0.45 ? cool : tone < 0.8 ? green : warm;
        c.strokeStyle = css(color, tone < 0.45 ? 0.78 : 1.18 + random() * 0.18, 0.5);
        c.lineWidth = 1 + random() * 1.1;
        wrapped(w, x, y, 18, (px, py) => {
          c.beginPath();
          c.moveTo(px, py);
          c.quadraticCurveTo(px + lean * 0.3, py - length * 0.6, px + lean, py - length);
          c.stroke();
        });
      }
      if (!clover) return;
      for (let i = 0; i < 46; i++) {
        const x = random() * w;
        const y = random() * h;
        const kind = random();
        wrapped(w, x, y, 8, (px, py) => {
          c.fillStyle =
            kind < 0.55
              ? 'rgba(214,214,200,0.85)'
              : kind < 0.85
                ? 'rgba(206,176,52,0.9)'
                : 'rgba(168,110,160,0.85)';
          for (let k = 0; k < 4; k++) {
            c.beginPath();
            c.arc(px + Math.cos(k * 1.57) * 1.7, py + Math.sin(k * 1.57) * 1.7, 1.5, 0, 7);
            c.fill();
          }
        });
      }
    }),
  );
}

/** Wind-rippled sand with grit. */
export function sandTexture(base: number): THREE.Texture {
  return keep(`sand ${base}`, () =>
    paintedTexture(SIZE, SIZE, (c, w, h) => {
      const sand = rgb(base);
      const warp = tileNoise(SIZE, 4, 3, 73);
      const broad = tileNoise(SIZE, 3, 4, 79);
      const grain = tileNoise(SIZE, 128, 2, 83);
      paintPixels(c, w, h, (i, x, y) => {
        // Whole waves across the picture, bent by the noise, so the ripples tile.
        const phase = (y / h) * 22 + (x / w) * 3 + warp[i] * 4.5;
        const ripple = Math.sin(phase * Math.PI * 2);
        const strength = 0.035 + Math.max(0, broad[i] - 0.45) * 0.24;
        const shade = 0.96 + ripple * strength + (broad[i] - 0.5) * 0.14 + (grain[i] - 0.5) * 0.14;
        return [sand[0] * shade, sand[1] * (shade * 0.99), sand[2] * (shade * 0.96)];
      });
      const random = createRng(89);
      for (let i = 0; i < 240; i++) {
        const size = 0.7 + random() * 1.8;
        c.fillStyle = css(sand, random() < 0.5 ? 0.62 : 1.16, 0.75);
        c.beginPath();
        c.arc(random() * w, random() * h, size, 0, 7);
        c.fill();
      }
    }),
  );
}

/** Bare rock: broad facets, cracks and lichen. */
export function rockTexture(base: number, lichen = true): THREE.Texture {
  return keep(`rock ${base} ${lichen}`, () =>
    paintedTexture(SIZE, SIZE, (c, w, h) => {
      const stone = rgb(base);
      const broad = tileNoise(SIZE, 4, 5, 97);
      const ridge = tileNoise(SIZE, 6, 4, 101);
      const grain = tileNoise(SIZE, 64, 3, 103);
      const moss = tileNoise(SIZE, 7, 4, 107);
      paintPixels(c, w, h, (i) => {
        // Cracks run where the ridge noise crosses its middle.
        const crack = Math.max(0, 1 - Math.abs(ridge[i] - 0.5) * 26);
        const shade = 0.82 + broad[i] * 0.36 + (grain[i] - 0.5) * 0.3 - crack * 0.3;
        const color = [stone[0] * shade, stone[1] * shade, stone[2] * shade * 1.01];
        const grow = lichen ? Math.max(0, moss[i] - 0.6) * 3 : 0;
        return mixRgb(color, [118, 126, 78], Math.min(0.5, grow));
      });
    }),
  );
}

/** Snow: nearly white with blue hollows. */
export function snowTexture(): THREE.Texture {
  return keep('snow', () =>
    paintedTexture(SIZE, SIZE, (c, w, h) => {
      const broad = tileNoise(SIZE, 5, 4, 109);
      const grain = tileNoise(SIZE, 96, 2, 113);
      paintPixels(c, w, h, (i) => {
        const t = Math.max(0, Math.min(1, broad[i] * 1.5 - 0.25));
        const color = mixRgb([140, 158, 186], [184, 190, 198], t);
        const shade = 0.97 + (grain[i] - 0.5) * 0.1;
        return color.map((v) => v * shade);
      });
    }),
  );
}

/** Loose gravel and trodden earth. */
export function gravelTexture(base: number): THREE.Texture {
  return keep(`gravel ${base}`, () =>
    paintedTexture(SIZE, SIZE, (c, w, h) => {
      const earth = rgb(base);
      const broad = tileNoise(SIZE, 5, 4, 127);
      const grain = tileNoise(SIZE, 80, 3, 131);
      paintPixels(c, w, h, (i) => {
        const shade = 0.84 + broad[i] * 0.2 + (grain[i] - 0.5) * 0.36;
        return earth.map((v) => v * shade);
      });
      const random = createRng(137);
      for (let i = 0; i < 1100; i++) {
        const x = random() * w;
        const y = random() * h;
        const size = 1.2 + random() * 3.2;
        const tone = 0.78 + random() * 0.6;
        wrapped(w, x, y, 6, (px, py) => {
          c.fillStyle = 'rgba(40,34,26,0.35)';
          c.beginPath();
          c.ellipse(px + 1, py + 1.2, size, size * 0.78, 0, 0, 7);
          c.fill();
          c.fillStyle = css(earth, tone);
          c.beginPath();
          c.ellipse(px, py, size, size * 0.72, 0, 0, 7);
          c.fill();
        });
      }
    }),
  );
}

/** Square stone paving with worn joints and the odd patterned slab, `tiles` a side. */
export function pavingTexture(base: number, tiles = 8): THREE.Texture {
  return keep(`paving ${base} ${tiles}`, () =>
    paintedTexture(
      SIZE * 2,
      SIZE * 2,
      (c, w, h) => {
        const stone = rgb(base);
        const random = createRng(139);
        const tile = w / tiles;
        c.fillStyle = css(stone, 0.62);
        c.fillRect(0, 0, w, h);
        for (let a = 0; a < tiles; a++) {
          for (let b = 0; b < tiles; b++) {
            const x = a * tile;
            const y = b * tile;
            // Every fourth slab is laid as four small ones.
            const split = random() < 0.24 ? 2 : 1;
            const part = tile / split;
            for (let p = 0; p < split; p++) {
              for (let q = 0; q < split; q++) {
                const tone = 0.9 + random() * 0.2;
                const warm = random();
                const color = mixRgb(
                  stone,
                  warm < 0.3 ? [190, 150, 110] : [150, 156, 166],
                  random() * 0.22,
                );
                c.fillStyle = css(color, tone);
                c.fillRect(x + p * part + 2, y + q * part + 2, part - 4, part - 4);
                c.fillStyle = 'rgba(255,255,255,0.12)';
                c.fillRect(x + p * part + 2, y + q * part + 2, part - 4, 2);
                c.fillStyle = 'rgba(0,0,0,0.10)';
                c.fillRect(x + p * part + 2, y + q * part + part - 4, part - 4, 2);
              }
            }
          }
        }
        const stain = tileNoise(SIZE, 5, 4, 149);
        const grain = tileNoise(SIZE, 96, 2, 151);
        const image = c.getImageData(0, 0, w, h);
        for (let i = 0; i < w * h; i++) {
          const x = i % w;
          const y = Math.floor(i / w);
          const at = (y >> 1) * SIZE + (x >> 1);
          const shade = 0.9 + stain[at] * 0.2 + (grain[at] - 0.5) * 0.16;
          for (let k = 0; k < 3; k++) image.data[i * 4 + k] *= shade;
        }
        c.putImageData(image, 0, 0);
      },
      { anisotropy: byDetail(16, 4) },
    ),
  );
}

/** Soft noise for the broad patches. */
export function patchTexture(): THREE.Texture {
  return keep('patches', () =>
    paintedTexture(256, 256, (c, w, h) => {
      const a = tileNoise(256, 6, 5, 157);
      const b = tileNoise(256, 24, 3, 163);
      paintPixels(c, w, h, (i) => [a[i] * 255, b[i] * 255, 0]);
    }),
  );
}

export interface GroundLook {
  map: THREE.Texture;
  /** One copy of the picture covers this much ground, units. */
  tile: number;
  /** Multiplies the darkest and the lightest patches. */
  dark: readonly [number, number, number];
  light: readonly [number, number, number];
  /** The broad patches repeat every this far, units. */
  patch: number;
  /** How much of the larger second copy shows, 0 to 1. */
  blend?: number;
  /** Mown stripes: their width, strength, and how far from the middle they reach, units. */
  mown?: { width: number; strength: number; reach: number };
}

const WORLD_VERTEX = `#include <begin_vertex>
vGround = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;`;

/** A matte material that lays a ground picture over whatever it is put on, by world position. */
export function groundMaterial(
  look: GroundLook,
  options: THREE.MeshLambertMaterialParameters = {},
): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial(options);
  const mown = look.mown ?? { width: 1, strength: 0, reach: 1 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uGround: { value: look.map },
      uPatches: { value: patchTexture() },
      uTile: { value: 1 / look.tile },
      uPatch: { value: 1 / look.patch },
      uBlend: { value: look.blend ?? 0.35 },
      uDark: { value: new THREE.Vector3(...look.dark) },
      uLight: { value: new THREE.Vector3(...look.light) },
      uMown: { value: new THREE.Vector3(1 / mown.width, mown.strength, mown.reach) },
    });
    shader.vertexShader =
      'varying vec2 vGround;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', WORLD_VERTEX);
    shader.fragmentShader =
      `varying vec2 vGround;
uniform sampler2D uGround;
uniform sampler2D uPatches;
uniform float uTile;
uniform float uPatch;
uniform float uBlend;
uniform vec3 uDark;
uniform vec3 uLight;
uniform vec3 uMown;
` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `vec2 turned = vec2( vGround.x * 0.8 + vGround.y * 0.6, vGround.y * 0.8 - vGround.x * 0.6 );
vec3 near = texture2D( uGround, vGround * uTile ).rgb;
vec3 far = texture2D( uGround, turned * uTile * 0.23 + 0.31 ).rgb;
vec2 patches = texture2D( uPatches, vGround * uPatch ).rg;
float patchMix = smoothstep( 0.32, 0.68, patches.r * 0.72 + patches.g * 0.28 );
float stripe = smoothstep( -0.12, 0.12, sin( turned.x * uMown.x * 3.14159 ) ) * 2.0 - 1.0;
stripe *= uMown.y * ( 1.0 - smoothstep( uMown.z * 0.7, uMown.z, length( vGround ) + patches.r * 14.0 ) );
diffuseColor.rgb *= mix( near, far, uBlend ) * mix( uDark, uLight, patchMix ) * ( 1.0 + stripe );`,
      );
  };
  material.customProgramCacheKey = () => 'ground';
  return material;
}

/** The big flat ground a track lies on. Split up so depth stays precise near the camera. */
export function groundPlane(look: GroundLook, size: number, segments: number): THREE.Mesh {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size, segments, segments),
    groundMaterial(look),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

/** A meadow: Pinewood's and the Theme Park's grass. */
export function meadow(mownReach: number): GroundLook {
  return {
    map: grassTexture(0x679647),
    tile: 7,
    dark: [0.8, 0.88, 0.78],
    light: [1.16, 1.08, 0.98],
    patch: 95,
    mown: { width: 3.4, strength: 0.055, reach: mownReach },
  };
}
