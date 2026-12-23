// The covered stretch of a street circuit: two walls along the lower road
// with their inner faces at the tunnel's half-width, a roof on top, dark
// lintels over both mouths and a double row of ceiling lights inside. The
// roof's shadow darkens the road; the cars dim themselves in cars.ts.

import * as THREE from 'three';
import { mapToWorld, type TrackData } from '../sim/trackData';
import { createColorBatch } from './scenery/colorBatch';

const WALL_COLOR = 0x8a8f99;
const ROOF_COLOR = 0x5b616d;
const LINTEL_COLOR = 0x3a3f4b;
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

export function addTunnel(scene: THREE.Scene, data: TrackData): void {
  const tunnel = data.tunnel;
  if (!tunnel) return;
  const from = mapToWorld(data, tunnel.from);
  const to = mapToWorld(data, tunnel.to);
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  // Boxes are laid out along local x, then turned onto the tunnel's axis.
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
  for (const side of [-1, 1]) {
    const p = at(0, side * (tunnel.halfWidth + TUNNEL_WALL_THICKNESS / 2));
    batch.box(
      length,
      tunnel.wallHeight,
      TUNNEL_WALL_THICKNESS,
      WALL_COLOR,
      p.x,
      tunnel.wallHeight / 2,
      p.z,
      turn,
    );
  }
  batch.box(
    length,
    tunnel.roofThickness,
    outer * 2,
    ROOF_COLOR,
    middle.x,
    tunnel.wallHeight + tunnel.roofThickness / 2,
    middle.z,
    turn,
  );
  for (const end of [-1, 1]) {
    const depth = LINTEL_DEPTH + LINTEL_PROUD;
    const p = at(end * (length / 2 + LINTEL_PROUD - depth / 2), 0);
    batch.box(
      depth,
      LINTEL_DROP + LINTEL_PROUD,
      (outer + LINTEL_PROUD) * 2,
      LINTEL_COLOR,
      p.x,
      tunnel.wallHeight + tunnel.roofThickness + LINTEL_PROUD - (LINTEL_DROP + LINTEL_PROUD) / 2,
      p.z,
      turn,
    );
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
