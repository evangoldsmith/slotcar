// What a bridge's sides are made of: planks, cut stone, cast concrete,
// painted steel with rivets, or plain painted wood. u runs from the deck's
// foot up over the parapet, v along the road.

import type * as THREE from 'three';
import { createRng } from '../../sim/rng';
import type { BridgeStyle } from '../../sim/trackData';
import { cachedTextures, css, mixRgb, paintedTexture, paintPixels, rgb, tileNoise } from './noise';

const keep = cachedTextures();
/** Road covered by one picture, units. */
export const BRIDGE_TILE = 4.8;

export function bridgeTexture(style: BridgeStyle, color: number): THREE.Texture {
  return keep(`bridge ${style} ${color}`, () =>
    paintedTexture(128, 512, (c, w, h) => {
      const base = rgb(color);
      const random = createRng(221);
      const noise = tileNoise(512, 6, 5, 223);
      if (style === 'wood' || style === 'trestle') {
        // Long boards laid along the road, each its own shade, with grain and nails.
        const boards = 5;
        for (let k = 0; k < boards; k++) {
          for (const half of [0, 1]) {
            const shade = 0.8 + random() * 0.32;
            c.fillStyle = css(base, shade);
            c.fillRect((k * w) / boards, (half * h) / 2, w / boards, h / 2);
            for (let g = 0; g < 9; g++) {
              c.fillStyle = `rgba(50,30,14,${0.05 + random() * 0.12})`;
              c.fillRect((k * w) / boards + random() * (w / boards), (half * h) / 2, 1, h / 2);
            }
            c.fillStyle = 'rgba(40,24,12,0.55)';
            c.fillRect((k * w) / boards, (half * h) / 2 + ((k % 2) * h) / 4, w / boards, 2);
          }
          c.fillStyle = 'rgba(40,24,12,0.6)';
          c.fillRect((k * w) / boards, 0, 2, h);
        }
      } else if (style === 'stone') {
        c.fillStyle = css(base, 0.6);
        c.fillRect(0, 0, w, h);
        for (let row = 0; row < 4; row++) {
          let y = (row % 2) * -30;
          while (y < h) {
            const length = 44 + random() * 44;
            c.fillStyle = css(
              mixRgb(base, [140, 132, 118], random() * 0.4),
              0.82 + random() * 0.32,
            );
            c.fillRect((row * w) / 4 + 1.5, y + 1.5, w / 4 - 3, length - 3);
            y += length;
          }
        }
      } else {
        paintPixels(c, w, h, (_, x, y) => {
          const shade = 0.9 + noise[(y % 512) * 512 + x * 3] * 0.2;
          return base.map((v) => v * shade);
        });
        if (style === 'concrete') {
          c.fillStyle = 'rgba(40,44,54,0.4)';
          for (let k = 0; k < 4; k++) c.fillRect(0, (k * h) / 4, w, 2);
          // A painted band and streaks below the parapet.
          c.fillStyle = 'rgba(232,73,60,0.85)';
          c.fillRect(w * 0.42, 0, w * 0.07, h);
          for (let k = 0; k < 40; k++) {
            c.fillStyle = `rgba(50,50,56,${random() * 0.12})`;
            c.fillRect(0, random() * h, w * (0.2 + random() * 0.3), 2 + random() * 5);
          }
        }
        if (style === 'painted') {
          c.fillStyle = 'rgba(232,73,60,0.95)';
          for (let k = 0; k < 8; k++) {
            c.beginPath();
            c.moveTo(w * 0.34, (k * h) / 8);
            c.lineTo(w * 0.52, ((k + 0.5) * h) / 8);
            c.lineTo(w * 0.34, ((k + 1) * h) / 8);
            c.fill();
          }
          c.fillStyle = 'rgba(255,255,255,0.75)';
          for (let k = 0; k < 24; k++) {
            c.beginPath();
            c.arc(w * 0.1, ((k + 0.5) * h) / 24, 3, 0, 7);
            c.fill();
          }
        }
      }
    }),
  );
}
