// The covered stretch of a street circuit: two walls along the lower road,
// tiled inside and stone outside, a roof laid out as a little promenade
// (paving, planters, benches, a railing and skylights), signed portals over
// both mouths, a double row of ceiling lights and arrows along the walls.
// The roof's shadow darkens the road; the cars dim themselves in cars.ts.

import * as THREE from 'three';
import type { Track } from '../sim/track';
import { mapToWorld, type TrackData } from '../sim/trackData';
import { createColorBatch } from './scenery/colorBatch';
import { groundMaterial, pavingTexture } from './textures/ground';
import { cachedTextures, paintedTexture } from './textures/noise';
import { quayTexture, tunnelTileTexture } from './textures/street';

const LINTEL_COLOR = 0x3a4252;
const STONE_TRIM = 0xb3a88f;
const LIGHT_COLOR = 0xfff1c0;
/** Wall thickness, units; walls stand outside the half-width. */
export const TUNNEL_WALL_THICKNESS = 0.5;
/** Lintels over the mouths: thickness along the road and drop below the roof, units. */
const LINTEL_DEPTH = 0.6;
const LINTEL_DROP = 0.5;
/** Lintels stand this far proud of the roof and walls, so no faces share a plane and flicker, units. */
const LINTEL_PROUD = 0.05;
/** Ceiling lights: spacing along the tunnel, offset either side of the axis, size, units. */
const LIGHT_SPACING = 3;
const LIGHT_OFFSET = 1.2;
const LIGHT_SIZE = { length: 0.9, width: 0.18, height: 0.05 };
/** On the roof, nothing stands within this distance of the road that crosses over it, units. */
const OVERPASS_GAP = 5.2;
const OVERPASS_HEIGHT = 1;
/** Planters and benches along the roof, units apart. */
const ROOF_SPACING = 2.6;

const keep = cachedTextures();
const signTexture = () =>
  keep('tunnel sign', () =>
    paintedTexture(
      1024,
      128,
      (c, w, h) => {
        c.fillStyle = '#26304a';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#e8b53a';
        c.fillRect(0, 0, w, 10);
        c.fillRect(0, h - 10, w, 10);
        for (const x of [0, w - 150]) {
          for (let k = 0; k < 5; k++) {
            c.beginPath();
            c.moveTo(x + k * 30, h - 10);
            c.lineTo(x + k * 30 + 15, h - 10);
            c.lineTo(x + k * 30 + 45, 10);
            c.lineTo(x + k * 30 + 30, 10);
            c.fill();
          }
        }
        c.fillStyle = '#26304a';
        c.fillRect(190, 10, w - 380, h - 20);
        c.fillStyle = '#f4efe2';
        c.font = 'bold 70px Fredoka, "Arial Rounded MT Bold", Arial, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('HARBOR TUNNEL', w / 2, h / 2 + 4, 600);
      },
      { repeat: false },
    ),
  );

export function addTunnel(scene: THREE.Scene, data: TrackData, track: Track): void {
  const tunnel = data.tunnel;
  if (!tunnel) return;
  const from = mapToWorld(data, tunnel.from);
  const to = mapToWorld(data, tunnel.to);
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  // Everything is laid out along local x, then turned onto the tunnel's axis.
  const turn = -Math.atan2(to.z - from.z, to.x - from.x);
  const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
  const along = { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
  const across = { x: -along.z, z: along.x };
  const at = (u: number, v: number) => ({
    x: middle.x + along.x * u + across.x * v,
    z: middle.z + along.z * u + across.z * v,
  });

  const batch = createColorBatch();
  const outer = tunnel.halfWidth + TUNNEL_WALL_THICKNESS;
  const top = tunnel.wallHeight + tunnel.roofThickness;
  /** A box with a picture on its long sides, `tile` units wide. */
  const wall = (
    v: number,
    thickness: number,
    height: number,
    y: number,
    map: THREE.Texture,
    tile: number,
    tall: number,
  ) => {
    const geometry = new THREE.BoxGeometry(length, height, thickness);
    const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
    // Faces 4 and 5 of a box are its ±z sides: vertices 16 to 23.
    for (let k = 0; k < uv.count; k++) {
      const long = k >= 16;
      uv.setXY(
        k,
        uv.getX(k) * (long ? length / tile : thickness / tile),
        uv.getY(k) * (height / tall),
      );
    }
    const p = at(0, v);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map }));
    mesh.position.set(p.x, y, p.z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  };
  for (const side of [-1, 1]) {
    // The tiled lining, then the stone outside it.
    wall(
      side * (tunnel.halfWidth + 0.06),
      0.12,
      tunnel.wallHeight,
      tunnel.wallHeight / 2,
      tunnelTileTexture(),
      2.6,
      2.6,
    );
    wall(
      side * (tunnel.halfWidth + 0.31),
      TUNNEL_WALL_THICKNESS - 0.12,
      tunnel.wallHeight,
      tunnel.wallHeight / 2,
      quayTexture(),
      3.2,
      1.9,
    );
    const foot = at(0, side * (tunnel.halfWidth - 0.05));
    batch.box(length, 0.16, 0.14, 0xb98a2c, foot.x, 0.08, foot.z, turn);
    for (let u = -length / 2 + 2; u < length / 2 - 1; u += 4) {
      const p = at(u, side * (outer + 0.02));
      batch.box(0.4, tunnel.wallHeight, 0.16, STONE_TRIM, p.x, tunnel.wallHeight / 2, p.z, turn);
    }
    const coping = at(0, side * outer);
    batch.box(length, 0.16, 0.34, STONE_TRIM, coping.x, top + 0.04, coping.z, turn);
  }
  // The roof: paved on top, dark beams under it.
  const roof = new THREE.Mesh(new THREE.BoxGeometry(length, tunnel.roofThickness, outer * 2), [
    ...[0, 1].map(() => new THREE.MeshLambertMaterial({ color: LINTEL_COLOR })),
    groundMaterial({
      map: pavingTexture(0x8f7f66, 8),
      tile: 3.4,
      dark: [0.92, 0.92, 0.94],
      light: [1.08, 1.05, 1],
      patch: 18,
    }),
    new THREE.MeshLambertMaterial({ color: 0x5b616d }),
    ...[0, 1].map(() => new THREE.MeshLambertMaterial({ color: LINTEL_COLOR })),
  ]);
  roof.position.set(middle.x, tunnel.wallHeight + tunnel.roofThickness / 2, middle.z);
  roof.rotation.y = turn;
  roof.castShadow = roof.receiveShadow = true;
  scene.add(roof);
  for (let u = -length / 2 + 1.5; u < length / 2; u += LIGHT_SPACING) {
    const p = at(u, 0);
    batch.box(0.22, 0.12, tunnel.halfWidth * 2, 0x4a505c, p.x, tunnel.wallHeight - 0.05, p.z, turn);
  }

  // The promenade, clear of the road crossing over it.
  const high = track.centerline.filter(
    (_, i) => track.elevation[i] > OVERPASS_HEIGHT && i % 4 === 0,
  );
  const clear = (p: { x: number; z: number }) =>
    high.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > OVERPASS_GAP);
  let k = 0;
  for (let u = -length / 2 + 1.4; u < length / 2 - 1; u += ROOF_SPACING / 2, k++) {
    for (const side of [-1, 1]) {
      const rail = at(u, side * (outer - 0.05));
      if (clear(rail)) {
        batch.box(0.05, 0.62, 0.05, LINTEL_COLOR, rail.x, top + 0.4, rail.z, turn);
        for (const lift of [0.4, 0.7])
          batch.box(ROOF_SPACING / 2, 0.035, 0.035, LINTEL_COLOR, rail.x, top + lift, rail.z, turn);
      }
      if ((k + (side > 0 ? 1 : 0)) % 2) continue;
      const spot = at(u, side * (outer - 0.85));
      if (!clear(spot)) continue;
      if (k % 4 < 2) {
        batch.box(1.5, 0.42, 0.7, 0x8d8069, spot.x, top + 0.21, spot.z, turn);
        for (let b = 0; b < 4; b++) {
          const q = at(u - 0.54 + b * 0.36, side * (outer - 0.85));
          const bush = new THREE.Matrix4().makeTranslation(q.x, top + 0.56, q.z);
          batch.add(
            new THREE.IcosahedronGeometry(0.3, 0),
            [0x4f8f45, 0x6aa650, 0x3f7a3e, 0x8a5fb0][(b + k) % 4],
            bush,
          );
        }
      } else {
        batch.box(1.4, 0.07, 0.42, 0xa9783f, spot.x, top + 0.42, spot.z, turn);
        const back = at(u, side * (outer - 1.05));
        batch.box(1.4, 0.3, 0.06, 0xa9783f, back.x, top + 0.68, back.z, turn);
        for (const end of [-0.55, 0.55]) {
          const leg = at(u + end, side * (outer - 0.85));
          batch.box(0.08, 0.4, 0.4, 0x2b3245, leg.x, top + 0.2, leg.z, turn);
        }
      }
    }
  }

  for (const end of [-1, 1]) {
    const depth = LINTEL_DEPTH + LINTEL_PROUD;
    const p = at(end * (length / 2 + LINTEL_PROUD - depth / 2), 0);
    batch.box(
      depth,
      LINTEL_DROP + LINTEL_PROUD,
      (outer + LINTEL_PROUD) * 2,
      LINTEL_COLOR,
      p.x,
      top + LINTEL_PROUD - (LINTEL_DROP + LINTEL_PROUD) / 2,
      p.z,
      turn,
    );
    batch.box(depth + 0.1, 0.14, (outer + 0.12) * 2, STONE_TRIM, p.x, top + 0.12, p.z, turn);
    for (const side of [-1, 1]) {
      const post = at(
        end * (length / 2 + LINTEL_PROUD - depth / 2),
        side * (outer - TUNNEL_WALL_THICKNESS / 2),
      );
      batch.box(
        depth + 0.06,
        top,
        TUNNEL_WALL_THICKNESS + 0.1,
        STONE_TRIM,
        post.x,
        top / 2,
        post.z,
        turn,
      );
      // Hazard stripes at bumper height.
      for (let s = 0; s < 4; s++) {
        const q = at(
          end * (length / 2 + LINTEL_PROUD + 0.04),
          side * (outer - TUNNEL_WALL_THICKNESS / 2),
        );
        batch.box(
          0.03,
          0.18,
          TUNNEL_WALL_THICKNESS + 0.1,
          s % 2 ? 0x22262f : 0xe0a92c,
          q.x,
          0.2 + s * 0.18,
          q.z,
          turn,
        );
      }
    }
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 0.55),
      new THREE.MeshLambertMaterial({ map: signTexture(), emissive: 0x222222 }),
    );
    const face = at(end * (length / 2 + LINTEL_PROUD + 0.03), 0);
    sign.position.set(face.x, top - LINTEL_DROP / 2 + 0.02, face.z);
    sign.rotation.y = Math.atan2(along.x * end, along.z * end);
    scene.add(sign);
  }
  const structure = batch.build();
  if (structure) scene.add(structure);

  const count = Math.floor(length / LIGHT_SPACING);
  const lights = new THREE.InstancedMesh(
    new THREE.BoxGeometry(LIGHT_SIZE.length, LIGHT_SIZE.height, LIGHT_SIZE.width),
    new THREE.MeshBasicMaterial({ color: LIGHT_COLOR }),
    count * 2,
  );
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Matrix4().makeRotationY(turn);
  for (let k = 0; k < count; k++) {
    const u = -length / 2 + (k + 0.5) * LIGHT_SPACING;
    for (const [j, side] of [-1, 1].entries()) {
      const p = at(u, side * LIGHT_OFFSET);
      matrix.copy(rotation).setPosition(p.x, tunnel.wallHeight - LIGHT_SIZE.height, p.z);
      lights.setMatrixAt(k * 2 + j, matrix);
    }
  }
  lights.frustumCulled = false;
  scene.add(lights);
}
