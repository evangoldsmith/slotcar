// House fronts for the town: upper floors with framed windows, shutters and
// flower boxes, ground floors with shop windows and doors, and roof tiles.
// One picture is one bay wide and one floor high. Plaster comes in the
// building's own color; the rest is the same everywhere.

import type * as THREE from 'three';
import { createRng } from '../../sim/rng';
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
const WIDTH = 256;
const HEIGHT = 160;
/** Vertical faces are lit to about their own color, so walls are painted close to how they should look. */
const PLASTER_SHADE = 0.86;

const number = (color: string) => parseInt(color.slice(1), 16);

function plaster(c: Paint, w: number, h: number, color: string): number[] {
  const base = rgb(number(color)).map((v) => v * PLASTER_SHADE);
  const stain = tileNoise(256, 4, 5, 301);
  const grain = tileNoise(256, 64, 2, 303);
  paintPixels(c, w, h, (_, x, y) => {
    const at = (y % 256) * 256 + (x % 256);
    const shade = 0.93 + stain[at] * 0.13 + (grain[at] - 0.5) * 0.08;
    return base.map((v) => v * shade);
  });
  return base;
}

function windowPane(c: Paint, x: number, y: number, w: number, h: number, lit: boolean): void {
  c.fillStyle = 'rgba(30,34,46,0.35)';
  c.fillRect(x - 7, y - 5, w + 14, h + 12);
  c.fillStyle = '#ece7da';
  c.fillRect(x - 6, y - 6, w + 12, h + 12);
  const glass = c.createLinearGradient(x, y, x + w * 0.6, y + h);
  if (lit) {
    glass.addColorStop(0, '#f7d99a');
    glass.addColorStop(1, '#d9a55c');
  } else {
    glass.addColorStop(0, '#a9d3e8');
    glass.addColorStop(0.5, '#5f93b3');
    glass.addColorStop(1, '#3c6580');
  }
  c.fillStyle = glass;
  c.fillRect(x, y, w, h);
  // A curtain drawn back to each side, and the sky's reflection.
  c.fillStyle = 'rgba(250,246,236,0.75)';
  for (const side of [0, 1]) {
    c.beginPath();
    c.moveTo(x + side * w, y);
    c.lineTo(x + side * w + (side ? -1 : 1) * w * 0.26, y);
    c.quadraticCurveTo(
      x + side * w + (side ? -1 : 1) * w * 0.2,
      y + h * 0.5,
      x + side * w + (side ? -1 : 1) * w * 0.06,
      y + h,
    );
    c.lineTo(x + side * w, y + h);
    c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.beginPath();
  c.moveTo(x + w * 0.2, y + h);
  c.lineTo(x + w * 0.62, y);
  c.lineTo(x + w * 0.8, y);
  c.lineTo(x + w * 0.38, y + h);
  c.fill();
  c.fillStyle = '#ece7da';
  c.fillRect(x + w / 2 - 2.5, y, 5, h);
  c.fillRect(x, y + h * 0.36, w, 4);
}

function flowerBox(c: Paint, x: number, y: number, w: number, seed: number): void {
  const random = createRng(seed);
  c.fillStyle = '#8a5b3a';
  c.fillRect(x, y, w, 11);
  for (let k = 0; k < 40; k++) {
    c.fillStyle =
      k < 22
        ? css([72, 128, 58], 0.8 + random() * 0.5)
        : ['#e2506a', '#f2bf2e', '#f3ede0', '#b64fc0'][k % 4];
    const size = k < 22 ? 5 : 3.4;
    c.beginPath();
    c.arc(x + random() * w, y - random() * 9, size * (0.6 + random() * 0.5), 0, 7);
    c.fill();
  }
}

/** Upper floors: two bays wide, so neighbors differ. */
export function upperFloorTexture(color: string): THREE.Texture {
  return keep(`upper ${color}`, () =>
    paintedTexture(WIDTH * 2, HEIGHT, (c, w, h) => {
      const base = plaster(c, w, h, color);
      const shutter = mixRgb(base, [44, 92, 104], 0.72);
      // A string course between floors, casting a line of shade.
      c.fillStyle = css(base, 1.12);
      c.fillRect(0, h - 12, w, 9);
      c.fillStyle = 'rgba(30,34,46,0.28)';
      c.fillRect(0, h - 3, w, 3);
      c.fillRect(0, 0, w, 3);
      for (const bay of [0, 1]) {
        const left = bay * WIDTH;
        const [x, y, ww, wh] = [left + 84, 26, 88, 100];
        for (const side of [-1, 1]) {
          const sx = side < 0 ? x - 42 : x + ww + 10;
          c.fillStyle = 'rgba(30,34,46,0.3)';
          c.fillRect(sx + 2, y - 2, 32, wh + 8);
          c.fillStyle = css(shutter);
          c.fillRect(sx, y - 4, 32, wh + 8);
          c.fillStyle = 'rgba(0,0,0,0.22)';
          for (let k = 0; k < 14; k++) c.fillRect(sx + 4, y + 2 + k * 7, 24, 2.5);
        }
        windowPane(c, x, y, ww, wh, bay === 1);
        c.fillStyle = css(base, 1.16);
        c.fillRect(x - 14, y - 16, ww + 28, 9);
        c.fillStyle = 'rgba(30,34,46,0.3)';
        c.fillRect(x - 12, y + wh + 8, ww + 24, 4);
        flowerBox(c, x - 4, y + wh - 2, ww + 8, 311 + bay);
      }
    }),
  );
}

/** Street level: a shop front in one bay and a door in the next, on a stone base. */
export function groundFloorTexture(color: string): THREE.Texture {
  return keep(`ground ${color}`, () =>
    paintedTexture(WIDTH * 2, HEIGHT, (c, w, h) => {
      const base = plaster(c, w, h, color);
      const trim = mixRgb(base, [38, 60, 84], 0.78);
      c.fillStyle = css(mixRgb(base, [120, 114, 104], 0.7));
      c.fillRect(0, h - 26, w, 26);
      c.fillStyle = 'rgba(30,34,46,0.25)';
      for (let k = 0; k < 8; k++) c.fillRect((k * w) / 8, h - 26, 2, 26);
      c.fillRect(0, h - 27, w, 2);
      c.fillStyle = css(base, 1.12);
      c.fillRect(0, 0, w, 9);
      c.fillStyle = 'rgba(30,34,46,0.28)';
      c.fillRect(0, 9, w, 3);
      // The shop: a sign board over a wide window with goods in it.
      c.fillStyle = css(trim);
      c.fillRect(20, 24, 216, 116);
      c.fillStyle = css(trim, 1.35);
      c.fillRect(24, 26, 208, 20);
      c.fillStyle = 'rgba(250,240,210,0.95)';
      for (let k = 0; k < 7; k++) c.fillRect(62 + k * 19, 31, 12, 10);
      const glass = c.createLinearGradient(30, 52, 180, 136);
      glass.addColorStop(0, '#f8e2b2');
      glass.addColorStop(1, '#c89a62');
      c.fillStyle = glass;
      c.fillRect(30, 52, 196, 76);
      const random = createRng(317);
      for (let k = 0; k < 16; k++) {
        c.fillStyle = ['#c23a2c', '#2f6fe0', '#3f8a4c', '#e9e2d0', '#7a4a90', '#d98a2c'][k % 6];
        const tall = 12 + random() * 26;
        c.fillRect(36 + k * 11.6, 126 - tall, 9, tall);
      }
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.beginPath();
      c.moveTo(60, 128);
      c.lineTo(110, 52);
      c.lineTo(138, 52);
      c.lineTo(88, 128);
      c.fill();
      c.fillStyle = css(trim);
      for (const x of [94, 160]) c.fillRect(x, 52, 5, 76);
      // The house door beside it, with a fanlight, steps and a lamp.
      c.fillStyle = css(base, 1.16);
      c.fillRect(338, 26, 92, 134);
      c.fillStyle = '#5b3a26';
      c.fillRect(346, 56, 76, 104);
      c.fillStyle = 'rgba(0,0,0,0.3)';
      for (const [x, y] of [
        [354, 64],
        [390, 64],
        [354, 108],
        [390, 108],
      ]) {
        c.fillRect(x, y, 24, 34);
      }
      c.fillStyle = '#e9b84a';
      c.beginPath();
      c.arc(412, 106, 4, 0, 7);
      c.fill();
      c.fillStyle = '#8fc0d8';
      c.fillRect(346, 34, 76, 18);
      for (const x of [278, 462]) {
        c.fillStyle = '#f7e6b0';
        c.beginPath();
        c.arc(x, 62, 7, 0, 7);
        c.fill();
        c.fillStyle = '#2b3040';
        c.fillRect(x - 2, 44, 4, 12);
      }
    }),
  );
}

/** Rows of rounded terracotta tiles. */
export function roofTileTexture(): THREE.Texture {
  return keep('roof tiles', () =>
    paintedTexture(256, 256, (c, w, h) => {
      const random = createRng(331);
      c.fillStyle = '#6d3420';
      c.fillRect(0, 0, w, h);
      const across = 10;
      const down = 10;
      for (let r = down; r >= 0; r--) {
        for (let k = -1; k <= across; k++) {
          const x = (k + (r % 2) / 2) * (w / across);
          const y = (r * h) / down;
          const shade = 0.72 + random() * 0.34;
          c.fillStyle = css([178, 88, 56], shade);
          c.beginPath();
          c.ellipse(x + w / across / 2, y - 6, w / across / 2 - 1, h / down - 2, 0, 0, Math.PI);
          c.fill();
          c.fillStyle = css([210, 122, 84], shade, 0.4);
          c.fillRect(x + 5, y - 6, 4, h / down - 8);
        }
      }
    }),
  );
}

/** Plain city blocks further out: four windows, some lit, white so each building tints it. */
export function outskirtTexture(): THREE.Texture {
  return keep('outskirts', () =>
    paintedTexture(256, 128, (c, w, h) => {
      const noise = tileNoise(256, 5, 4, 337);
      paintPixels(c, w, h, (i) => {
        const v = 224 + noise[i % (256 * 128)] * 26;
        return [v, v, v];
      });
      c.fillStyle = 'rgba(40,44,60,0.18)';
      c.fillRect(0, h - 8, w, 8);
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.fillRect(0, h - 14, w, 6);
      for (let k = 0; k < 4; k++) {
        const x = 14 + k * 64;
        c.fillStyle = 'rgba(40,44,60,0.35)';
        c.fillRect(x - 2, 24, 40, 76);
        c.fillStyle = '#ffffff';
        c.fillRect(x - 3, 22, 40, 74);
        c.fillStyle = ['#6f9dba', '#567f9c', '#e6c078', '#6f9dba'][k];
        c.fillRect(x + 1, 26, 32, 66);
        c.fillStyle = '#ffffff';
        c.fillRect(x + 15, 26, 4, 66);
        c.fillRect(x + 1, 50, 32, 3);
        if (k % 2) {
          // A little balcony.
          c.fillStyle = 'rgba(50,56,72,0.75)';
          for (let b = 0; b < 8; b++) c.fillRect(x - 5 + b * 6, 78, 2, 24);
          c.fillRect(x - 6, 76, 46, 3);
          c.fillRect(x - 6, 101, 46, 5);
        }
      }
    }),
  );
}
