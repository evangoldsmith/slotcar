// What a street circuit is built from: painted concrete barriers, sidewalk
// slabs with a kerb stone, the harbor's stone quay, tunnel tiles and plain
// city asphalt.

import type * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { byDetail } from '../detail';
import { cachedTextures, css, mixRgb, paintedTexture, paintPixels, rgb, tileNoise } from './noise';

const keep = cachedTextures();

/**
 * Barriers: one red and one white block along v, and across u the face
 * toward the road (0 to 0.4), the top (to 0.6) and the back.
 */
export function barrierTexture(): THREE.Texture {
  return keep('barrier', () =>
    paintedTexture(
      256,
      512,
      (c, w, h) => {
        const wear = tileNoise(256, 6, 5, 401);
        const grain = tileNoise(256, 72, 2, 403);
        const red = [196, 48, 40];
        const white = [214, 212, 204];
        paintPixels(c, w, h, (_, x, y) => {
          const at = (y % 256) * 256 + x;
          const u = x / w;
          const top = u > 0.4 && u < 0.6;
          // Dirt gathers at the foot of both faces; scuffs run along the road side.
          const foot = Math.max(0, 1 - Math.min(u, 1 - u) / 0.12);
          const scuff = u > 0.06 && u < 0.24 && wear[at] > 0.66 ? 0.9 : 1;
          const shade =
            (top ? 0.78 : 0.98) * scuff * (0.93 + wear[at] * 0.12 + (grain[at] - 0.5) * 0.1) -
            foot * 0.3;
          return (y < h / 2 ? red : white).map((v) => v * shade);
        });
        // Joints between the blocks, a lifting slot and bolts on each face.
        for (const y of [0, h / 2]) {
          c.fillStyle = 'rgba(20,22,30,0.55)';
          c.fillRect(0, y, w, 5);
          c.fillStyle = 'rgba(255,255,255,0.28)';
          c.fillRect(0, y + 5, w, 3);
          for (const x of [0.02, 0.9]) {
            c.fillStyle = 'rgba(20,22,30,0.5)';
            c.fillRect(w * x, y + h * 0.17, w * 0.06, h * 0.16);
          }
          for (const x of [0.33, 0.67]) {
            for (const v of [0.05, 0.45]) {
              c.fillStyle = 'rgba(20,22,30,0.5)';
              c.beginPath();
              c.arc(w * x, y + h * v, 5, 0, 7);
              c.fill();
              c.fillStyle = 'rgba(235,235,235,0.7)';
              c.beginPath();
              c.arc(w * x - 1, y + h * v - 1, 2.4, 0, 7);
              c.fill();
            }
          }
        }
      },
      { anisotropy: byDetail(16, 4) },
    ),
  );
}

/** Sidewalk: staggered slabs across u, the last tenth is the kerb stone. */
export function sidewalkTexture(base: number): THREE.Texture {
  return keep(`sidewalk ${base}`, () =>
    paintedTexture(
      256,
      512,
      (c, w, h) => {
        const random = createRng(409);
        const stone = rgb(base);
        c.fillStyle = css(stone, 0.55);
        c.fillRect(0, 0, w, h);
        const rows = 10;
        const across = 4;
        const slabs = w * 0.88;
        for (let r = 0; r < rows; r++) {
          for (let k = -1; k < across; k++) {
            const x = ((k + (r % 2) / 2) * slabs) / across;
            const left = Math.max(0, x) + 1.5;
            const right = Math.min(slabs, x + slabs / across) - 1.5;
            if (right <= left) continue;
            const color = mixRgb(
              stone,
              random() < 0.4 ? [178, 142, 108] : [140, 146, 156],
              random() * 0.2,
            );
            c.fillStyle = css(color, 0.9 + random() * 0.18);
            c.fillRect(left, (r * h) / rows + 1.5, right - left, h / rows - 3);
            c.fillStyle = 'rgba(255,255,255,0.13)';
            c.fillRect(left, (r * h) / rows + 1.5, right - left, 2);
          }
        }
        for (let r = 0; r < 4; r++) {
          c.fillStyle = css([150, 146, 138], 0.86 + random() * 0.2);
          c.fillRect(w * 0.885, (r * h) / 4 + 2, w * 0.115, h / 4 - 4);
        }
        const stain = tileNoise(256, 6, 4, 411);
        const image = c.getImageData(0, 0, w, h);
        for (let i = 0; i < w * h; i++) {
          const shade = 0.9 + stain[(Math.floor(i / w) % 256) * 256 + (i % w)] * 0.2;
          for (let k = 0; k < 3; k++) image.data[i * 4 + k] *= shade;
        }
        c.putImageData(image, 0, 0);
      },
      { anisotropy: byDetail(16, 4) },
    ),
  );
}

/** Rough blocks of the quay wall, green with weed at the waterline. */
export function quayTexture(): THREE.Texture {
  return keep('quay', () =>
    paintedTexture(256, 128, (c, w, h) => {
      const random = createRng(419);
      c.fillStyle = '#4b463d';
      c.fillRect(0, 0, w, h);
      for (let r = 0; r < 4; r++) {
        for (let k = -1; k < 5; k++) {
          const x = (k + (r % 2) / 2) * (w / 5);
          c.fillStyle = css([168, 152, 124], 0.72 + random() * 0.34);
          c.fillRect(x + 2, (r * h) / 4 + 2, w / 5 - 4, h / 4 - 4);
        }
      }
      const weed = c.createLinearGradient(0, h * 0.45, 0, h);
      weed.addColorStop(0, 'rgba(60,92,58,0)');
      weed.addColorStop(1, 'rgba(48,78,52,0.85)');
      c.fillStyle = weed;
      c.fillRect(0, 0, w, h);
    }),
  );
}

/** Inside the tunnel: glazed tiles with a colored band. */
export function tunnelTileTexture(): THREE.Texture {
  return keep('tunnel tiles', () =>
    paintedTexture(256, 256, (c, w, h) => {
      const random = createRng(421);
      c.fillStyle = '#7f8792';
      c.fillRect(0, 0, w, h);
      for (let r = 0; r < 16; r++) {
        for (let k = -1; k < 9; k++) {
          const band = r === 9 || r === 10;
          c.fillStyle = css(band ? [232, 128, 52] : [214, 218, 220], 0.84 + random() * 0.2);
          c.fillRect((k + (r % 2) / 2) * 32 + 1, r * 16 + 1, 30, 14);
        }
      }
      const grime = c.createLinearGradient(0, h * 0.6, 0, h);
      grime.addColorStop(0, 'rgba(40,42,50,0)');
      grime.addColorStop(1, 'rgba(40,42,50,0.6)');
      c.fillStyle = grime;
      c.fillRect(0, 0, w, h);
    }),
  );
}

/** Worn city asphalt, for the streets around the circuit. */
export function asphaltTexture(): THREE.Texture {
  return keep('asphalt', () =>
    paintedTexture(256, 256, (c, w, h) => {
      const grain = tileNoise(256, 90, 2, 431);
      const stain = tileNoise(256, 5, 4, 433);
      paintPixels(c, w, h, (i) => {
        const v = 66 + stain[i] * 22 + (grain[i] - 0.5) * 26;
        return [v, v * 1.02, v * 1.08];
      });
    }),
  );
}
