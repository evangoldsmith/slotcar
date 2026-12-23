// Steel guard rails beside a mountain road, wherever the ground falls away:
// a double-ridged beam on posts, with red reflectors.

import * as THREE from 'three';
import type { Track } from '../../sim/track';
import { profileStrip, type ProfilePoint } from '../ribbons';
import { cachedTextures, paintedTexture } from '../textures/noise';
import { addCopies, standing, type Copy } from './instances';
import { shapeMaterial, shapeOf } from './shapes';

/** The rail's distance from the centerline, and where the drop is measured, units. */
const RAIL_LINE = 3.68;
const DROP_AT = 8;
/** A drop deeper than this over that distance gets a rail, units. */
const MIN_DROP = 0.9;
/** Rails shorter than this many samples are left out, and gaps shorter than it are closed. */
const MIN_RUN = 26;
const POST_SAMPLES = 8;
/** Not on the bridge, which has parapets, units. */
const MAX_BUMP = 0.2;

const keep = cachedTextures();
const steelTexture = () =>
  keep('steel', () =>
    paintedTexture(64, 256, (c, w, h) => {
      const shine = c.createLinearGradient(0, 0, w, 0);
      for (const [at, color] of [
        [0, '#777d87'],
        [0.2, '#b9bec6'],
        [0.38, '#7d838d'],
        [0.5, '#5f656f'],
        [0.62, '#7d838d'],
        [0.8, '#b9bec6'],
        [1, '#777d87'],
      ] as const) {
        shine.addColorStop(at, color);
      }
      c.fillStyle = shine;
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(40,44,52,0.5)';
      c.fillRect(0, 0, w, 3);
      c.fillStyle = '#d2372b';
      c.fillRect(w * 0.42, h * 0.45, w * 0.16, h * 0.06);
    }),
  );

export function addGuardRails(scene: THREE.Scene, track: Track): void {
  const { centerline, normals, elevation, bump } = track;
  const n = centerline.length;
  const ground = track.terrain.height;
  const posts: Copy[] = [];
  for (const side of [-1, 1]) {
    const steep = centerline.map((p, i) => {
      if (bump[i] > MAX_BUMP) return false;
      const x = p.x + normals[i].x * side * DROP_AT;
      const z = p.z + normals[i].z * side * DROP_AT;
      return elevation[i] - ground(x, z) > MIN_DROP;
    });
    // Close short gaps, then drop short runs.
    for (const value of [true, false]) {
      let run = 0;
      for (let k = 0; k < n * 2; k++) {
        const i = k % n;
        if (steep[i] !== value) {
          run++;
          continue;
        }
        if (run > 0 && run < MIN_RUN) {
          for (let back = 1; back <= run; back++) {
            const j = (i - back + n) % n;
            if (bump[j] <= MAX_BUMP) steep[j] = value;
          }
        }
        run = 0;
      }
    }
    const at = side * RAIL_LINE;
    const beam: ProfilePoint[] = [
      { at, lift: 0.24, u: 0 },
      { at: at - side * 0.05, lift: 0.31, u: 0.22 },
      { at: at + side * 0.02, lift: 0.4, u: 0.5 },
      { at: at - side * 0.05, lift: 0.49, u: 0.78 },
      { at, lift: 0.56, u: 1 },
    ];
    scene.add(
      profileStrip(
        track,
        beam,
        new THREE.MeshLambertMaterial({ map: steelTexture(), vertexColors: true }),
        { tile: 2.4, only: (i) => steep[i], castShadow: true },
      ),
    );
    for (let i = 0; i < n; i += POST_SAMPLES) {
      if (!steep[i]) continue;
      const out = side * (RAIL_LINE + 0.06);
      posts.push({
        matrix: standing(
          centerline[i].x + normals[i].x * out,
          elevation[i],
          centerline[i].z + normals[i].z * out,
          Math.atan2(normals[i].x, normals[i].z),
        ),
      });
    }
  }
  const post = shapeOf([
    {
      geometry: new THREE.BoxGeometry(0.07, 1.2, 0.1),
      color: 0x5d626c,
      top: 0x9298a2,
      at: [0, 0, 0],
    },
  ]);
  addCopies(scene, post, shapeMaterial(), posts, { castShadow: true });
}
