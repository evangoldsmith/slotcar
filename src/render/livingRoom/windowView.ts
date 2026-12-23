// What the living room's window looks out on: a garden with a tree, a
// fence, flower beds and the hills beyond, under a sky with clouds.

import type * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { cachedTextures, css, paintedTexture } from '../textures/noise';

const keep = cachedTextures();

export function gardenView(): THREE.Texture {
  return keep('garden', () =>
    paintedTexture(
      768,
      512,
      (c, w, h) => {
        const random = createRng(641);
        const sky = c.createLinearGradient(0, 0, 0, h * 0.7);
        sky.addColorStop(0, '#6fb8ea');
        sky.addColorStop(1, '#e4f4fb');
        c.fillStyle = sky;
        c.fillRect(0, 0, w, h);
        const cloud = (x: number, y: number, size: number) => {
          for (let k = 0; k < 9; k++) {
            c.fillStyle = `rgba(255,255,255,${0.5 + random() * 0.4})`;
            c.beginPath();
            c.ellipse(
              x + (random() - 0.5) * size * 2,
              y + (random() - 0.5) * size * 0.4,
              size * (0.4 + random() * 0.4),
              size * 0.28,
              0,
              0,
              7,
            );
            c.fill();
          }
        };
        cloud(150, 90, 62);
        cloud(480, 60, 80);
        cloud(660, 140, 46);
        const hills = (y: number, tall: number, color: string, seed: number) => {
          c.fillStyle = color;
          c.beginPath();
          c.moveTo(0, h);
          for (let x = 0; x <= w; x += 12) {
            c.lineTo(
              x,
              y - Math.sin(x * 0.008 + seed) * tall - Math.sin(x * 0.019 + seed * 2) * tall * 0.4,
            );
          }
          c.lineTo(w, h);
          c.fill();
        };
        hills(300, 36, '#a9c9c0', 1);
        hills(330, 28, '#8bb692', 3);
        for (let k = 0; k < 60; k++) {
          c.fillStyle = css([84, 138, 92], 0.8 + random() * 0.4);
          c.beginPath();
          c.arc(random() * w, 330 + random() * 22, 8 + random() * 12, 0, 7);
          c.fill();
        }
        const lawn = c.createLinearGradient(0, 350, 0, h);
        lawn.addColorStop(0, '#8dc26a');
        lawn.addColorStop(1, '#5e9a48');
        c.fillStyle = lawn;
        c.fillRect(0, 350, w, h - 350);
        // A white picket fence with flowers in front.
        c.fillStyle = '#f1ede2';
        c.fillRect(0, 372, w, 6);
        c.fillRect(0, 400, w, 6);
        for (let x = 4; x < w; x += 22) {
          c.beginPath();
          c.moveTo(x, 424);
          c.lineTo(x, 362);
          c.lineTo(x + 6, 352);
          c.lineTo(x + 12, 362);
          c.lineTo(x + 12, 424);
          c.fill();
        }
        for (let k = 0; k < 260; k++) {
          const flower = k % 3 === 0;
          c.fillStyle = flower
            ? ['#e0506a', '#f2bf2e', '#f7f2e6', '#a764c8'][k % 4]
            : css([70, 128, 58], 0.8 + random() * 0.5);
          c.beginPath();
          c.arc(random() * w, 424 + random() * 26, flower ? 4 : 8, 0, 7);
          c.fill();
        }
        // The tree, with light through its leaves.
        c.fillStyle = '#6b4a31';
        c.beginPath();
        c.moveTo(566, 470);
        c.lineTo(584, 250);
        c.lineTo(608, 250);
        c.lineTo(630, 470);
        c.fill();
        for (let k = 0; k < 240; k++) {
          const a = random() * Math.PI * 2;
          const r = Math.sqrt(random());
          c.fillStyle = css(
            [88, 150, 66],
            0.62 + (1 - (Math.sin(a) * r + 1) / 2) * 0.6 + random() * 0.15,
          );
          c.beginPath();
          c.arc(596 + Math.cos(a) * r * 128, 180 + Math.sin(a) * r * 104, 16 + random() * 12, 0, 7);
          c.fill();
        }
        // A bird box and a swing.
        c.fillStyle = '#c25a3c';
        c.fillRect(584, 300, 26, 30);
        c.fillStyle = '#2f2a28';
        c.beginPath();
        c.arc(597, 314, 6, 0, 7);
        c.fill();
        c.strokeStyle = '#8a7458';
        c.lineWidth = 2.5;
        for (const x of [502, 532]) {
          c.beginPath();
          c.moveTo(x, 236);
          c.lineTo(x, 404);
          c.stroke();
        }
        c.fillStyle = '#c23a2c';
        c.fillRect(496, 402, 42, 7);
      },
      { repeat: false },
    ),
  );
}
