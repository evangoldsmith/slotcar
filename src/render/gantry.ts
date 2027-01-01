// The gantry over the start line: a lattice truss on two braced legs, a
// banner with the game's name between checkers on both faces, and a row of
// lamps. Low enough for the follow camera to pass over it and high enough
// for the chase camera to pass under.

import * as THREE from 'three';
import type { Track } from '../sim/track';
import { createColorBatch } from './scenery/colorBatch';
import { paintedTexture, cachedTextures } from './textures/noise';

/** The legs' height, and the banner's middle, height and thickness, units. */
const LEG_HEIGHT = 2.75;
const BANNER_MIDDLE = 2.42;
const BANNER_HEIGHT = 0.62;
const BANNER_THICKNESS = 0.24;
/** Legs stand this far beyond each edge of the racing surface, units. */
const LEG_OUTSET = 1.4;
/** Each leg is four posts on a square this wide, braced every so often, units. */
const LEG_WIDTH = 0.3;
const POST = 0.05;
const BRACE_STEP = 0.45;
const STEEL = 0xe4e7ec;
const FOOT = 0x2b3040;
const CAP = 0xf4503f;
const LAMPS = 7;

const keep = cachedTextures();

function bannerTexture(): THREE.Texture {
  return keep('banner', () =>
    paintedTexture(
      1024,
      96,
      (c, w, h) => {
        c.fillStyle = '#f04a3a';
        c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,255,255,0.12)';
        c.fillRect(0, 0, w, h * 0.45);
        const square = h / 4;
        for (const start of [0, w - square * 8]) {
          for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 4; j++) {
              c.fillStyle = (i + j) % 2 ? '#1d2433' : '#fffdf7';
              c.fillRect(start + i * square, j * square, square, square);
            }
          }
        }
        c.fillStyle = '#fffdf7';
        c.strokeStyle = '#1d2433';
        c.lineWidth = 9;
        c.lineJoin = 'round';
        c.font = `bold ${h * 0.7}px Fredoka, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.strokeText('RAIL RACERS', w / 2, h * 0.55);
        c.fillText('RAIL RACERS', w / 2, h * 0.55);
      },
      { repeat: false },
    ),
  );
}

export function addGantry(scene: THREE.Scene, track: Track): void {
  const start = track.centerline[0];
  const normal = track.normals[0];
  const group = new THREE.Group();
  group.position.set(start.x, track.elevation[0], start.z);
  // Local x runs across the road.
  group.rotation.y = Math.atan2(-normal.z, normal.x);

  const batch = createColorBatch();
  const out = track.definition.width / 2 + LEG_OUTSET;
  const bar = (a: THREE.Vector3, b: THREE.Vector3, thick: number, color: number) => {
    const along = b.clone().sub(a);
    const matrix = new THREE.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        along.clone().normalize(),
      ),
      new THREE.Vector3(thick, along.length(), thick),
    );
    batch.add(new THREE.BoxGeometry(1, 1, 1), color, matrix);
  };
  const half = LEG_WIDTH / 2;
  for (const side of [-1, 1]) {
    const x = side * out;
    batch.box(LEG_WIDTH + 0.3, 0.14, LEG_WIDTH + 0.3, FOOT, x, 0.07, 0);
    batch.box(LEG_WIDTH + 0.12, 0.08, LEG_WIDTH + 0.12, CAP, x, LEG_HEIGHT, 0);
    for (const dx of [-half, half]) {
      for (const dz of [-half, half]) {
        batch.box(POST, LEG_HEIGHT, POST, STEEL, x + dx, LEG_HEIGHT / 2, dz);
      }
    }
    for (let y = 0.2, k = 0; y + BRACE_STEP < LEG_HEIGHT; y += BRACE_STEP, k++) {
      const flip = k % 2 ? 1 : -1;
      for (const face of [-half, half]) {
        bar(
          new THREE.Vector3(x - half * flip, y, face),
          new THREE.Vector3(x + half * flip, y + BRACE_STEP, face),
          POST * 0.7,
          STEEL,
        );
        bar(
          new THREE.Vector3(x + face, y, half * flip),
          new THREE.Vector3(x + face, y + BRACE_STEP, -half * flip),
          POST * 0.7,
          STEEL,
        );
      }
    }
  }
  // Rails above and below the banner, and the lamps' hoods.
  for (const y of [
    BANNER_MIDDLE - BANNER_HEIGHT / 2 - 0.04,
    BANNER_MIDDLE + BANNER_HEIGHT / 2 + 0.03,
  ]) {
    batch.box(out * 2, 0.07, BANNER_THICKNESS + 0.06, STEEL, 0, y, 0);
  }
  const lamps = createColorBatch();
  for (let k = 0; k < LAMPS; k++) {
    const x = ((k + 0.5) / LAMPS - 0.5) * (out * 2 - 1);
    const y = BANNER_MIDDLE - BANNER_HEIGHT / 2 - 0.1;
    batch.box(0.26, 0.07, 0.3, FOOT, x, y, 0);
    lamps.box(0.2, 0.03, 0.24, 0xfff3c4, x, y - 0.045, 0);
  }
  const frame = batch.build();
  if (frame) group.add(frame);
  const glow = lamps.build();
  if (glow) {
    glow.material = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    glow.castShadow = false;
    group.add(glow);
  }

  const face = new THREE.MeshLambertMaterial({ map: bannerTexture() });
  const plain = new THREE.MeshLambertMaterial({ color: CAP });
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(out * 2 - LEG_WIDTH, BANNER_HEIGHT, BANNER_THICKNESS),
    [plain, plain, plain, plain, face, face],
  );
  banner.position.y = BANNER_MIDDLE;
  banner.castShadow = true;
  group.add(banner);
  scene.add(group);
}
