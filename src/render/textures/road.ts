// The road's paint as one picture across the racing surface: asphalt with its
// grain, the rubber laid either side of each slot, silver braids, the dark
// slots, worn edge lines and the joints between track pieces. Drawn once and
// mipmapped, so the slots stay smooth lines far down the road instead of
// breaking into dots. Also the striped curbs, the checkers, the border and
// the grid boxes.

import type * as THREE from 'three';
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
  type Paint,
} from './noise';

const keep = cachedTextures();

/** Length of road one picture covers: one piece of track, units. */
export const ROAD_TILE_LENGTH = 6;
const ASPHALT = rgb(0x4d5361);
const BRAID = rgb(0x9298a4);
const SLOT_COLOR = '#0f1115';
const NOISE_SIZE = 512;

/** Braids run from this far to this far either side of each slot, and the slot is this wide, units. */
export interface SlotShape {
  braidInner: number;
  braidOuter: number;
  slotHalf: number;
}

function paintAsphalt(c: Paint, width: number, height: number): void {
  const broad = tileNoise(NOISE_SIZE, 4, 4, 3);
  const grain = tileNoise(NOISE_SIZE, 128, 2, 9);
  const random = createRng(17);
  paintPixels(c, width, height, (_, x, y) => {
    const at = (y % NOISE_SIZE) * NOISE_SIZE + (x % NOISE_SIZE);
    const shade = 0.93 + broad[at] * 0.14 + (grain[at] - 0.5) * 0.17;
    return [ASPHALT[0] * shade, ASPHALT[1] * shade, ASPHALT[2] * shade];
  });
  // Loose chips of lighter and darker stone.
  for (let i = 0; i < (width * height) / 420; i++) {
    c.fillStyle = random() < 0.6 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.16)';
    const size = 1 + random() * 2;
    c.fillRect(random() * width, random() * height, size, size);
  }
}

/** The racing surface, `halfWidth` either side of the middle, with a slot at each offset. */
export function roadTexture(
  halfWidth: number,
  laneOffsets: readonly number[],
  slot: SlotShape,
): THREE.Texture {
  const width = byDetail(2048, 1024);
  const height = byDetail(1024, 512);
  return keep(`road ${width} ${laneOffsets.join()}`, () =>
    paintedTexture(
      width,
      height,
      (c) => {
        const perUnit = width / (halfWidth * 2);
        const px = (offset: number) => (offset + halfWidth) * perUnit;
        const strip = (from: number, to: number, color: string) => {
          c.fillStyle = color;
          c.fillRect(px(from), 0, (to - from) * perUnit, height);
        };
        paintAsphalt(c, width, height);

        // Rubber where the wheels run, in streaks that go all the way along so the picture tiles.
        const random = createRng(23);
        for (const lane of laneOffsets) {
          for (const wheel of [-0.29, 0.29]) {
            for (let k = 0; k < 26; k++) {
              const off = lane + wheel + (random() + random() - 1) * 0.17;
              const thick = 0.012 + random() * 0.03;
              strip(off, off + thick, `rgba(14,15,20,${0.05 + random() * 0.09})`);
            }
          }
        }

        // Edge lines, a little worn.
        for (const side of [-1, 1]) {
          const middle = side * (halfWidth - 0.13);
          strip(middle - 0.035, middle + 0.035, 'rgba(240,240,236,0.9)');
          for (let k = 0; k < 90; k++) {
            c.fillStyle = css(ASPHALT, 1, 0.55);
            c.fillRect(px(middle - 0.04 + random() * 0.07), random() * height, 2, 3 + random() * 9);
          }
        }

        for (const lane of laneOffsets) {
          for (const side of [-1, 1]) {
            const [a, b] = [slot.braidInner, slot.braidOuter].map((v) => lane + side * v);
            const [from, to] = a < b ? [a, b] : [b, a];
            strip(from - 0.012, to + 0.012, 'rgba(20,22,28,0.75)');
            const shine = c.createLinearGradient(px(from), 0, px(to), 0);
            shine.addColorStop(0, css(BRAID, 0.72));
            shine.addColorStop(0.35, css(BRAID, 1.12));
            shine.addColorStop(0.65, css(BRAID, 0.98));
            shine.addColorStop(1, css(BRAID, 0.7));
            c.fillStyle = shine;
            c.fillRect(px(from), 0, (to - from) * perUnit, height);
            // The weave of the braid.
            c.strokeStyle = 'rgba(60,66,80,0.35)';
            c.lineWidth = Math.max(1, width / 1400);
            const step = height / 128;
            c.save();
            c.beginPath();
            c.rect(px(from), 0, (to - from) * perUnit, height);
            c.clip();
            c.beginPath();
            for (let y = -step * 2; y < height + step * 2; y += step) {
              c.moveTo(px(from), y);
              c.lineTo(px(to), y + step);
              c.moveTo(px(to), y);
              c.lineTo(px(from), y + step);
            }
            c.stroke();
            c.restore();
          }
          // The slot, with a pale lip either side.
          strip(
            lane - slot.slotHalf - 0.018,
            lane + slot.slotHalf + 0.018,
            'rgba(120,126,140,0.9)',
          );
          strip(lane - slot.slotHalf, lane + slot.slotHalf, SLOT_COLOR);
        }

        // The joint between two pieces of track, kept off the braids and slots.
        const joint = Math.max(2, Math.round(height * 0.004));
        const busy = (offset: number) =>
          laneOffsets.some((lane) => Math.abs(offset - lane) < slot.braidOuter + 0.02);
        for (let x = 0; x < width; x += 4) {
          if (busy(x / perUnit - halfWidth)) continue;
          c.fillStyle = 'rgba(12,13,18,0.6)';
          c.fillRect(x, 0, 4, joint);
          c.fillStyle = 'rgba(255,255,255,0.10)';
          c.fillRect(x, joint, 4, joint);
        }
      },
      { anisotropy: byDetail(16, 4) },
    ),
  );
}

/** Two curb stripes along (v), rounded paint across (u), with scuffs. */
export function curbTexture(first: number, second: number): THREE.Texture {
  return keep(`curb ${first} ${second}`, () =>
    paintedTexture(
      64,
      512,
      (c, w, h) => {
        const colors = [rgb(first), rgb(second)];
        colors.forEach((color, i) => {
          c.fillStyle = css(color);
          c.fillRect(0, (i * h) / 2, w, h / 2);
        });
        const random = createRng(31);
        // Rubber and grime toward the road's side.
        const grime = c.createLinearGradient(0, 0, w, 0);
        grime.addColorStop(0, 'rgba(30,32,42,0.30)');
        grime.addColorStop(0.35, 'rgba(30,32,42,0.04)');
        grime.addColorStop(1, 'rgba(30,32,42,0.10)');
        c.fillStyle = grime;
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) {
          c.fillStyle = `rgba(30,32,42,${0.04 + random() * 0.09})`;
          c.fillRect(random() * w * 0.7, random() * h, 2 + random() * 14, 2 + random() * 26);
        }
        c.fillStyle = 'rgba(40,42,52,0.35)';
        for (const y of [0, h / 2]) c.fillRect(0, y, w, 3);
      },
      { anisotropy: byDetail(16, 4) },
    ),
  );
}

/** How the strip outside the curbs looks. */
export type BorderStyle = 'plastic' | 'concrete' | 'stone' | 'sand';

/** The strip between the curb and the ground, one tile every ROAD_TILE_LENGTH. */
export function borderTexture(style: BorderStyle): THREE.Texture {
  return keep(`border ${style}`, () =>
    paintedTexture(
      128,
      1024,
      (c, w, h) => {
        const base = {
          plastic: rgb(0xc9bfa8),
          concrete: rgb(0xa9adb5),
          stone: rgb(0x8d8b84),
          sand: rgb(0xc8ad80),
        }[style];
        const noise = tileNoise(NOISE_SIZE, 6, 5, 41);
        paintPixels(c, w, h, (_, x, y) => {
          const n = noise[(y % NOISE_SIZE) * NOISE_SIZE + ((x * 2) % NOISE_SIZE)];
          const shade = 0.9 + n * 0.2;
          return [base[0] * shade, base[1] * shade, base[2] * shade];
        });
        const random = createRng(43);
        if (style === 'stone') {
          // A row of cut stones with dark joints.
          for (let y = 0; y < h;) {
            const length = Math.min(h - y, 56 + random() * 60);
            c.fillStyle = css(
              mixRgb(base, [255, 255, 255], random() * 0.25),
              0.86 + random() * 0.2,
              0.6,
            );
            c.fillRect(0, y, w, length);
            c.fillStyle = 'rgba(60,60,58,0.55)';
            c.fillRect(0, y, w, 4);
            y += length;
          }
        } else {
          c.fillStyle = 'rgba(70,64,52,0.35)';
          for (const y of [0, h / 2]) c.fillRect(0, y, w, 3);
        }
        for (let i = 0; i < 160; i++) {
          c.fillStyle = `rgba(80,70,50,${random() * 0.12})`;
          c.fillRect(random() * w, random() * h, 2 + random() * 6, 2 + random() * 10);
        }
      },
      { anisotropy: byDetail(8, 4) },
    ),
  );
}

/** Black and white squares, `across` by `along` of them. */
export function checkerTexture(across: number, along: number): THREE.Texture {
  return keep(`checkers ${across} ${along}`, () =>
    paintedTexture(
      across * 32,
      along * 32,
      (c) => {
        for (let i = 0; i < across; i++) {
          for (let j = 0; j < along; j++) {
            c.fillStyle = (i + j) % 2 ? '#17191f' : '#fbfbf8';
            c.fillRect(i * 32, j * 32, 32, 32);
          }
        }
      },
      { repeat: false, anisotropy: byDetail(16, 4) },
    ),
  );
}

/** What the worn ground beside the road is made of. */
export type VergeStyle = 'dirt' | 'gravel' | 'sand' | 'shade';

const VERGE_COLORS: Record<Exclude<VergeStyle, 'shade'>, [number, number]> = {
  dirt: [0x755f3e, 0x937c54],
  gravel: [0x7d776b, 0x9e978a],
  sand: [0xa98254, 0xc4a071],
};

/** Worn ground that starts at the track's edge (u = 0) and breaks up into nothing (u = 1). */
export function vergeTexture(style: VergeStyle): THREE.Texture {
  return keep(`verge ${style}`, () =>
    paintedTexture(
      NOISE_SIZE,
      NOISE_SIZE,
      (c, w, h) => {
        if (style === 'shade') {
          // Indoors the track lies on a rug: only a soft shadow where the two meet.
          const soft = c.createLinearGradient(0, 0, w, 0);
          soft.addColorStop(0, 'rgba(20,24,30,0.42)');
          soft.addColorStop(0.18, 'rgba(20,24,30,0.2)');
          soft.addColorStop(0.55, 'rgba(20,24,30,0.05)');
          soft.addColorStop(1, 'rgba(20,24,30,0)');
          c.fillStyle = soft;
          c.fillRect(0, 0, w, h);
          return;
        }
        const [dark, light] = VERGE_COLORS[style].map(rgb);
        const edge = tileNoise(NOISE_SIZE, 5, 5, 51);
        const grain = tileNoise(NOISE_SIZE, 64, 3, 53);
        paintPixels(c, w, h, (i, x) => {
          const u = x / w;
          const cover = 1.12 - u * 1.25 + (edge[i] - 0.5) * 1.1 + (grain[i] - 0.5) * 0.35;
          const alpha = Math.max(0, Math.min(1, cover * 3.2 - 0.9));
          const color = mixRgb(dark, light, Math.max(0, Math.min(1, grain[i] * 1.5 - 0.25)));
          return [...color, alpha * (u > 0.94 ? (1 - u) / 0.06 : 1) * 0.92];
        });
        // Pebbles, each with a small shadow.
        const random = createRng(57);
        const pebbles = style === 'sand' ? 50 : 170;
        for (let i = 0; i < pebbles; i++) {
          const x = random() * random() * w * 0.95;
          const y = random() * h;
          const size = 1.5 + random() * 4;
          const tone = 0.8 + random() * 0.45;
          wrapped(h, x, y, 12, (px, py) => {
            if (px !== x) return;
            c.fillStyle = 'rgba(40,34,24,0.35)';
            c.beginPath();
            c.ellipse(px + 1.5, py + 1.5, size, size * 0.8, 0, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = css(light, tone);
            c.beginPath();
            c.ellipse(px, py, size, size * 0.75, 0, 0, Math.PI * 2);
            c.fill();
          });
        }
      },
      { anisotropy: byDetail(8, 4) },
    ),
  );
}

/** A lane's grid box: a white bracket the car starts behind, clear elsewhere. */
export function gridBoxTexture(): THREE.Texture {
  return keep('grid box', () =>
    paintedTexture(
      128,
      256,
      (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.fillStyle = 'rgba(248,248,244,0.92)';
        c.fillRect(4, h - 16, w - 8, 12);
        c.fillRect(4, h - 110, 11, 100);
        c.fillRect(w - 15, h - 110, 11, 100);
      },
      { repeat: false },
    ),
  );
}
