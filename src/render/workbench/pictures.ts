// Painted pictures for the workbench's big surfaces: the plank top, the green
// cutting mat, the pegboard wall and a spare piece of slot track.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';

const CREAM = '#fffdf7';

type Paint = (context: CanvasRenderingContext2D, width: number, height: number) => void;

function picture(width: number, height: number, paint: Paint): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) paint(context, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

/** Long planks with grain, for the bench top. */
export function planks(): THREE.Texture {
  return picture(2048, 1400, (c, w, h) => {
    const boards = 7;
    const shades = ['#c58a52', '#cc9259', '#bd824b', '#c98e56'];
    const random = createRng(11);
    for (let i = 0; i < boards; i++) {
      const top = (i * h) / boards;
      c.fillStyle = shades[i % shades.length];
      c.fillRect(0, top, w, h / boards);
      for (let grain = 0; grain < 26; grain++) {
        c.strokeStyle = `rgba(92,54,22,${0.06 + random() * 0.12})`;
        c.lineWidth = 1 + random() * 4;
        const y = top + (random() * h) / boards;
        const wave = () => y + random() * 16 - 8;
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(w * 0.3, wave(), w * 0.6, wave(), w, y);
        c.stroke();
      }
      c.fillStyle = 'rgba(60,32,12,.55)';
      c.fillRect(0, top - 2, w, 5);
    }
  });
}

/** A cutting mat: a grid with numbers along the top and a circle for the car. */
export function cuttingMat(): THREE.Texture {
  return picture(1400, 920, (c, w, h) => {
    const line = (x1: number, y1: number, x2: number, y2: number) => {
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
    };
    c.fillStyle = '#2f8f7f';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.28)';
    c.lineWidth = 2;
    for (let x = 50; x < w - 40; x += 50) line(x, 40, x, h - 40);
    for (let y = 60; y < h - 40; y += 50) line(50, y, w - 50, y);
    c.strokeStyle = CREAM;
    c.lineWidth = 5;
    c.strokeRect(50, 60, w - 100, h - 110);
    c.lineWidth = 4;
    c.beginPath();
    c.arc(w / 2, h / 2, 300, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = CREAM;
    c.font = '700 34px Fredoka, sans-serif';
    for (let i = 0; i < 13; i++) c.fillText(String(i), 44 + i * 100, 44);
  });
}

/** Board with rows of holes. `width` and `height` are its size in units. */
export function pegboard(width: number, height: number): THREE.Texture {
  return picture(1024, Math.round((1024 * height) / width), (c, w, h) => {
    const step = w / Math.round(width * 7);
    c.fillStyle = '#f0c27f';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(70,40,15,.55)';
    for (let x = step / 2; x < w; x += step) {
      for (let y = step / 2; y < h; y += step) {
        c.beginPath();
        c.arc(x, y, step * 0.1, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
}

/** Two slots and red and cream curbs. */
export function trackPiece(): THREE.Texture {
  return picture(256, 512, (c, w, h) => {
    c.fillStyle = '#4d556a';
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      c.fillStyle = (y / 64) % 2 ? '#ff5a4e' : CREAM;
      c.fillRect(0, y, 22, 64);
      c.fillRect(w - 22, y, 22, 64);
    }
    for (const x of [w * 0.32, w * 0.68]) {
      c.fillStyle = '#aab3c2';
      c.fillRect(x - 14, 0, 28, h);
      c.fillStyle = '#1d2433';
      c.fillRect(x - 6, 0, 12, h);
    }
  });
}
