// Seeded noise that repeats without a seam, and helpers for painting canvas
// textures from it. Everything here gives the same picture on every visit.

import * as THREE from 'three';
import { createRng, type Rng } from '../../sim/rng';

const fade = (t: number) => t * t * (3 - 2 * t);

/** Smooth noise in [0, 1] over a `size`-pixel square that tiles, `cells` bumps a side, finer octaves added. */
export function tileNoise(
  size: number,
  cells: number,
  octaves: number,
  seed: number,
): Float32Array {
  const out = new Float32Array(size * size);
  let weight = 1;
  let total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    const n = cells * 2 ** octave;
    const random = createRng(seed + octave * 101);
    const lattice = Float32Array.from({ length: n * n }, () => random());
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * n;
      const y0 = Math.floor(gy);
      const v = fade(gy - y0);
      const row0 = (y0 % n) * n;
      const row1 = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * n;
        const x0 = Math.floor(gx);
        const u = fade(gx - x0);
        const a = x0 % n;
        const b = (x0 + 1) % n;
        const top = lattice[row0 + a] + (lattice[row0 + b] - lattice[row0 + a]) * u;
        const bottom = lattice[row1 + a] + (lattice[row1 + b] - lattice[row1 + a]) * u;
        out[y * size + x] += (top + (bottom - top) * v) * weight;
      }
    }
    total += weight;
    weight *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

export type Paint = CanvasRenderingContext2D;

export interface TextureOptions {
  /** Repeat in both directions (the default), or clamp at the edges. */
  repeat?: boolean;
  /** Sharpness at glancing angles. */
  anisotropy?: number;
}

/** A texture painted once. Mipmapped, so it stays calm in the distance. */
export function paintedTexture(
  width: number,
  height: number,
  paint: (context: Paint, width: number, height: number) => void,
  { repeat = true, anisotropy = 8 }: TextureOptions = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('2D canvas is not available');
  paint(context, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
}

/** Sets every pixel from `color`, which returns red, green, blue (0 to 255) and maybe alpha (0 to 1). */
export function paintPixels(
  context: Paint,
  width: number,
  height: number,
  color: (index: number, x: number, y: number) => readonly number[],
): void {
  const image = context.createImageData(width, height);
  for (let i = 0; i < width * height; i++) {
    const c = color(i, i % width, Math.floor(i / width));
    image.data[i * 4] = c[0];
    image.data[i * 4 + 1] = c[1];
    image.data[i * 4 + 2] = c[2];
    image.data[i * 4 + 3] = c.length > 3 ? c[3] * 255 : 255;
  }
  context.putImageData(image, 0, 0);
}

/** Runs `draw` at (x, y) and again wrapped round each edge it crosses, so the picture still tiles. */
export function wrapped(
  size: number,
  x: number,
  y: number,
  reach: number,
  draw: (x: number, y: number) => void,
): void {
  for (const dx of [-size, 0, size]) {
    for (const dy of [-size, 0, size]) {
      const px = x + dx;
      const py = y + dy;
      if (px > -reach && px < size + reach && py > -reach && py < size + reach) draw(px, py);
    }
  }
}

/** Red, green and blue (0 to 255) of a hex color. */
export function rgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

/** Between two colors. */
export function mixRgb(
  a: readonly number[],
  b: readonly number[],
  t: number,
): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** A CSS color, `shade` times as bright. */
export function css(color: readonly number[], shade = 1, alpha = 1): string {
  const c = color.map((v) => Math.max(0, Math.min(255, Math.round(v * shade))));
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

/** A value picked from a list. */
export const pickFrom = <T>(list: readonly T[], random: Rng): T =>
  list[Math.floor(random() * list.length)];

/** Keeps one texture per key for the whole visit, so changing tracks doesn't paint it again. */
export function cachedTextures(): (key: string, make: () => THREE.Texture) => THREE.Texture {
  const kept = new Map<string, THREE.Texture>();
  return (key, make) => {
    const found = kept.get(key);
    if (found) return found;
    const made = make();
    kept.set(key, made);
    return made;
  };
}
