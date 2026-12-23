// Indoor surfaces: floorboards, a woven rug, wallpaper, and grain for cloth,
// wood, plaster and fur that is laid on from three sides, so any shape can
// carry it without texture coordinates of its own.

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
  type Paint,
} from './noise';

const keep = cachedTextures();
const hex = (color: string) => rgb(parseInt(color.slice(1), 16));

/** Under an indoor lamp, floors are lit to about 1.45 times their color. */
const FLOOR_SHADE = 0.72;

/** Oak boards, 8 rows, each with its own grain, knots and a dark joint. */
export function boardsTexture(tones: readonly string[]): THREE.Texture {
  return keep(`boards ${tones.join()}`, () =>
    paintedTexture(
      1024,
      1024,
      (c, w, h) => {
        const random = createRng(601);
        const rows = 8;
        const high = h / rows;
        for (let row = 0; row < rows; row++) {
          const y = row * high;
          for (let x = 0; x < w;) {
            const left = w - x;
            const long = left < 520 ? left : 240 + random() * 300;
            const tone = hex(tones[Math.floor(random() * tones.length)]).map(
              (v) => v * FLOOR_SHADE * (0.9 + random() * 0.18),
            );
            c.save();
            c.beginPath();
            c.rect(x, y, long, high);
            c.clip();
            c.fillStyle = css(tone);
            c.fillRect(x, y, long, high);
            // Cathedral grain round a middle line, and fine streaks all over.
            const middle = y + high * (0.3 + random() * 0.4);
            const from = x + random() * long;
            c.strokeStyle = css(tone, 0.72, 0.34);
            for (let k = 1; k < 13; k++) {
              c.lineWidth = 1 + random() * 1.4;
              c.beginPath();
              c.ellipse(
                from,
                middle,
                long * (0.12 + k * 0.1),
                k * 6.5 + random() * 3,
                0,
                0,
                Math.PI * 2,
              );
              c.stroke();
            }
            for (let k = 0; k < 90; k++) {
              c.fillStyle = css(tone, random() < 0.5 ? 0.7 : 1.22, 0.16);
              c.fillRect(x + random() * long, y + random() * high, 40 + random() * 160, 1.2);
            }
            if (random() < 0.4) {
              const [kx, ky] = [
                x + long * (0.2 + random() * 0.6),
                y + high * (0.25 + random() * 0.5),
              ];
              for (let k = 4; k > 0; k--) {
                c.fillStyle = css(tone, 0.4 + k * 0.12, 0.6);
                c.beginPath();
                c.ellipse(kx, ky, k * 4, k * 2.6, 0.2, 0, 7);
                c.fill();
              }
            }
            c.restore();
            c.fillStyle = 'rgba(40,22,10,0.6)';
            c.fillRect(x, y, 2.5, high);
            c.fillStyle = 'rgba(255,240,214,0.2)';
            c.fillRect(x + 2.5, y, 2, high);
            x += long;
          }
          c.fillStyle = 'rgba(40,22,10,0.6)';
          c.fillRect(0, y, w, 2.5);
          c.fillStyle = 'rgba(255,240,214,0.2)';
          c.fillRect(0, y + 2.5, w, 2);
        }
      },
      { anisotropy: byDetail(16, 4) },
    ),
  );
}

/** One flower of a rug's pattern. */
function rosette(c: Paint, x: number, y: number, size: number, petal: string, heart: string): void {
  c.fillStyle = petal;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    c.beginPath();
    c.ellipse(
      x + Math.cos(a) * size * 0.6,
      y + Math.sin(a) * size * 0.6,
      size * 0.42,
      size * 0.2,
      a,
      0,
      7,
    );
    c.fill();
  }
  c.fillStyle = heart;
  c.beginPath();
  c.arc(x, y, size * 0.27, 0, 7);
  c.fill();
}

/** The rug: a field strewn with small flowers, nested borders with a vine of rosettes, corner pieces and a medallion. */
export function rugTexture(color: string, border: string, pattern: string): THREE.Texture {
  return keep(`rug ${color}`, () =>
    paintedTexture(
      2048,
      1640,
      (c, w, h) => {
        const field = css(mixRgb(hex(color), hex(pattern), 0.35), 0.66);
        const deep = css(hex(pattern), 0.56);
        const pale = css(mixRgb(hex(border), hex(color), 0.12), 0.68);
        const warm = 'rgb(176,84,58)';
        const gold = 'rgb(188,140,62)';
        const navy = 'rgb(44,62,84)';
        c.fillStyle = field;
        c.fillRect(0, 0, w, h);
        const random = createRng(607);
        for (let y = 210; y < h - 180; y += 62) {
          for (let x = 210 + ((y / 62) % 2) * 31; x < w - 180; x += 62) {
            c.globalAlpha = 0.4 + random() * 0.25;
            rosette(c, x, y, 13, random() < 0.7 ? pale : warm, gold);
          }
        }
        c.globalAlpha = 1;
        const frame = (inset: number, width: number, style: string) => {
          c.strokeStyle = style;
          c.lineWidth = width;
          c.strokeRect(
            inset + width / 2,
            inset + width / 2,
            w - inset * 2 - width,
            h - inset * 2 - width,
          );
        };
        frame(0, 26, navy);
        frame(26, 10, gold);
        frame(36, 82, warm);
        frame(118, 8, pale);
        frame(126, 26, deep);
        frame(152, 6, gold);
        // The vine through the wide border.
        const vine = (x: number, y: number, k: number) => {
          rosette(c, x, y, k % 2 ? 27 : 20, k % 2 ? pale : gold, k % 2 ? navy : warm);
        };
        const nx = 30;
        const ny = 24;
        for (let k = 0; k <= nx; k++)
          for (const y of [77, h - 77]) vine(77 + (k * (w - 154)) / nx, y, k);
        for (let k = 1; k < ny; k++)
          for (const x of [77, w - 77]) vine(x, 77 + (k * (h - 154)) / ny, k);
        for (let k = 0; k < nx * 2; k++) {
          c.fillStyle = k % 2 ? gold : pale;
          for (const y of [139, h - 139])
            c.fillRect(140 + (k * (w - 280)) / (nx * 2), y - 6, 13, 12);
        }
        for (let k = 0; k < ny * 2; k++) {
          c.fillStyle = k % 2 ? gold : pale;
          for (const x of [139, w - 139])
            c.fillRect(x - 6, 140 + (k * (h - 280)) / (ny * 2), 12, 13);
        }
        const diamond = (
          cx: number,
          cy: number,
          rx: number,
          ry: number,
          style: string,
          scallops: number,
        ) => {
          c.fillStyle = style;
          c.beginPath();
          for (let k = 0; k <= 160; k++) {
            const a = (k / 160) * Math.PI * 2;
            const r = 1 / (Math.abs(Math.cos(a)) ** 1.25 + Math.abs(Math.sin(a)) ** 1.25);
            const s = r * (1 + 0.022 * Math.cos(a * scallops));
            c.lineTo(cx + Math.cos(a) * rx * s, cy + Math.sin(a) * ry * s);
          }
          c.fill();
        };
        for (const x of [158, w - 158])
          for (const y of [158, h - 158]) {
            c.save();
            c.beginPath();
            c.rect(158, 158, w - 316, h - 316);
            c.clip();
            diamond(x, y, 330, 270, deep, 16);
            diamond(x, y, 300, 245, warm, 16);
            diamond(x, y, 200, 160, pale, 16);
            diamond(x, y, 180, 144, navy, 16);
            c.restore();
          }
        diamond(w / 2, h / 2, 620, 430, deep, 24);
        diamond(w / 2, h / 2, 585, 404, warm, 24);
        diamond(w / 2, h / 2, 470, 318, pale, 24);
        diamond(w / 2, h / 2, 448, 302, navy, 24);
        diamond(w / 2, h / 2, 250, 170, gold, 16);
        diamond(w / 2, h / 2, 230, 156, warm, 16);
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          rosette(
            c,
            w / 2 + Math.cos(a) * 335,
            h / 2 + Math.sin(a) * 224,
            26,
            k % 2 ? pale : gold,
            warm,
          );
        }
        rosette(c, w / 2, h / 2, 104, pale, gold);
      },
      { repeat: false, anisotropy: byDetail(16, 4) },
    ),
  );
}

/** Wallpaper: soft stripes with a small sprig on every other one; one picture is two stripes wide. */
export function wallpaperTexture(color: string): THREE.Texture {
  return keep(`wallpaper ${color}`, () =>
    paintedTexture(256, 256, (c, w, h) => {
      const base = hex(color);
      const paper = tileNoise(256, 40, 3, 611);
      paintPixels(c, w, h, (i, x) => {
        const stripe = x < w / 2 ? 0.93 : 0.875;
        return base.map((v) => v * stripe * (0.97 + paper[i] * 0.06));
      });
      c.fillStyle = 'rgba(255,255,255,0.35)';
      for (const x of [0, w / 2]) c.fillRect(x, 0, 2, h);
      for (const [x, y] of [
        [w * 0.25, h * 0.25],
        [w * 0.75, h * 0.75],
      ]) {
        c.strokeStyle = 'rgba(126,142,104,0.6)';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x, y + 24);
        c.quadraticCurveTo(x - 6, y, x, y - 18);
        c.stroke();
        c.fillStyle = 'rgba(126,142,104,0.6)';
        for (const [dx, dy, a] of [
          [-10, 8, -0.7],
          [10, 2, 0.7],
          [-9, -8, -0.7],
        ]) {
          c.beginPath();
          c.ellipse(x + dx, y + dy, 9, 4, a, 0, 7);
          c.fill();
        }
        c.fillStyle = 'rgba(200,120,96,0.65)';
        for (let k = 0; k < 5; k++) {
          c.beginPath();
          c.arc(x + Math.cos(k * 1.257) * 6, y - 22 + Math.sin(k * 1.257) * 6, 4.4, 0, 7);
          c.fill();
        }
      }
    }),
  );
}

type Grain = 'cloth' | 'wood' | 'plaster' | 'fur' | 'carpet';

/** Grey grain, 0.5 for no change. */
function grainTexture(kind: Grain): THREE.Texture {
  return keep(`grain ${kind}`, () =>
    paintedTexture(256, 256, (c, w, h) => {
      const fine = tileNoise(256, 100, 2, 617);
      const broad = tileNoise(256, 6, 4, 619);
      const streak = tileNoise(256, 9, 4, 621);
      paintPixels(c, w, h, (i, x, y) => {
        let v: number;
        if (kind === 'cloth' || kind === 'carpet') {
          // Threads over and under one another.
          const size = kind === 'cloth' ? 8 : 16;
          const over = (Math.floor(x / size) + Math.floor(y / size)) % 2 === 0;
          const across = ((over ? y : x) % size) / size;
          const along = ((over ? x : y) % size) / size;
          v =
            0.3 +
            Math.sin(across * Math.PI) * 0.24 +
            Math.sin(along * Math.PI) * 0.06 +
            (broad[i] - 0.5) * 0.07;
          v += (fine[i] - 0.5) * (kind === 'carpet' ? 0.3 : 0.12);
        } else if (kind === 'wood') {
          const line = streak[((y * 6) % 256) * 256 + Math.floor(x / 5)];
          v = 0.36 + line * 0.3 + (fine[((y * 2) % 256) * 256 + Math.floor(x / 14)] - 0.5) * 0.2;
        } else if (kind === 'fur') {
          v = 0.32 + streak[((x * 3) % 256) + Math.floor(y / 2) * 256] * 0.2 + fine[i] * 0.2;
        } else {
          v = 0.44 + broad[i] * 0.08 + (fine[i] - 0.5) * 0.08;
        }
        const g = Math.max(0, Math.min(1, v)) * 255;
        return [g, g, g];
      });
    }),
  );
}

/**
 * Lays a grain over any material by world position, from three sides.
 * `tile` is how much one picture covers, units.
 */
export function grained<T extends THREE.MeshLambertMaterial | THREE.MeshPhongMaterial>(
  material: T,
  kind: Grain,
  tile: number,
): T {
  const map = grainTexture(kind);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uGrain: { value: map }, uTile: { value: 1 / tile } });
    shader.vertexShader =
      'varying vec3 vPlace;\nvarying vec3 vFacing;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vPlace = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
vFacing = mat3( modelMatrix ) * normal;`,
      );
    shader.fragmentShader =
      'varying vec3 vPlace;\nvarying vec3 vFacing;\nuniform sampler2D uGrain;\nuniform float uTile;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 grainSide = pow( abs( normalize( vFacing ) ), vec3( 5.0 ) );
grainSide /= grainSide.x + grainSide.y + grainSide.z;
float grain = texture2D( uGrain, vPlace.zy * uTile ).r * grainSide.x
  + texture2D( uGrain, vPlace.xz * uTile ).r * grainSide.y
  + texture2D( uGrain, vPlace.xy * uTile ).r * grainSide.z;
diffuseColor.rgb *= grain * 2.0;`,
      );
  };
  material.customProgramCacheKey = () => 'grained';
  return material;
}

export const cloth = (color: THREE.ColorRepresentation) =>
  grained(new THREE.MeshLambertMaterial({ color }), 'cloth', 2.8);

export const fur = (color: THREE.ColorRepresentation) =>
  grained(new THREE.MeshLambertMaterial({ color }), 'fur', 2.6);

export const wood = (color: THREE.ColorRepresentation, shininess = 30) =>
  grained(new THREE.MeshPhongMaterial({ color, shininess, specular: 0x222222 }), 'wood', 9);
