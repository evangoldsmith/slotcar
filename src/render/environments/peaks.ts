// Distant mountains with ridges, gullies and a ragged snow line, and rolling
// hills with tree lines, each kind merged into one mesh. Heights come from
// seeded noise over a cone, so no two are alike.

import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rockNoise } from '../desert/rock';

export interface PeakShape {
  x: number;
  z: number;
  radius: number;
  height: number;
  turn: number;
}

export interface PeakColors {
  rock: THREE.ColorRepresentation;
  /** Rock on the lit and shaded ridges varies between this and `rock`. */
  dark: THREE.ColorRepresentation;
  /** Around the foot: forest or scree. */
  foot: THREE.ColorRepresentation;
  snow: THREE.ColorRepresentation;
  /** Snow starts around this height, units. */
  snowLine: number;
}

const AROUND = 22;
const RINGS = 9;

/** One mountain: rings of points round a peak, pushed in and out into ridges. */
function peakGeometry(peak: PeakShape, colors: PeakColors, sink: number): THREE.BufferGeometry {
  const { radius, height, turn } = peak;
  const seed = turn * 97 + radius;
  const points: THREE.Vector3[] = [];
  for (let r = 0; r <= RINGS; r++) {
    const t = r / RINGS;
    for (let k = 0; k < AROUND; k++) {
      const angle = turn + (k / AROUND) * Math.PI * 2;
      const [cx, cz] = [Math.cos(angle), Math.sin(angle)];
      // Ridges run from the top down, so they depend mostly on the direction.
      const ridge = rockNoise(cx * 2.6 + seed, t * 0.8, cz * 2.6, 1);
      const rough = rockNoise(cx * 6 + seed, t * 5, cz * 6, 1);
      const reach =
        radius * (0.04 + t ** 1.15 * 0.96) * (1 + ridge * 0.34 * Math.sqrt(t) + rough * 0.09);
      const y = height * (1 - t) ** 1.12 * (1 + ridge * 0.16 * Math.sin(t * Math.PI)) - sink;
      points.push(new THREE.Vector3(cx * reach, r === RINGS ? -sink : y, cz * reach));
    }
  }
  const positions: number[] = [];
  const shades: number[] = [];
  const rock = new THREE.Color(colors.rock);
  const dark = new THREE.Color(colors.dark);
  const foot = new THREE.Color(colors.foot);
  const snow = new THREE.Color(colors.snow);
  const color = new THREE.Color();
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const y = (a.y + b.y + c.y) / 3;
    const x = (a.x + b.x + c.x) / 3;
    const z = (a.z + b.z + c.z) / 3;
    const patch = rockNoise(x + seed, y, z, radius * 0.16);
    color.copy(rock).lerp(dark, THREE.MathUtils.clamp(0.4 + patch * 0.9, 0, 1));
    color.lerp(foot, THREE.MathUtils.clamp(1.1 - (y / height) * 4.2 + patch * 0.5, 0, 1));
    if (y > colors.snowLine + patch * height * 0.16) color.copy(snow);
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z);
      shades.push(color.r, color.g, color.b);
    }
  };
  for (let r = 0; r < RINGS; r++) {
    for (let k = 0; k < AROUND; k++) {
      const a = points[r * AROUND + k];
      const b = points[r * AROUND + ((k + 1) % AROUND)];
      const c = points[(r + 1) * AROUND + k];
      const d = points[(r + 1) * AROUND + ((k + 1) % AROUND)];
      face(a, b, c);
      face(b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geometry.computeVertexNormals();
  geometry.translate(peak.x, 0, peak.z);
  return geometry;
}

/** Adds the mountains as one mesh. They stand beyond the fog. */
export function addPeaks(
  scene: THREE.Scene,
  peaks: readonly PeakShape[],
  colors: PeakColors,
  sink: number,
): void {
  if (peaks.length === 0) return;
  const pieces = peaks.map((peak) => peakGeometry(peak, colors, sink));
  const merged = mergeBufferGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  if (!merged) return;
  const mesh = new THREE.Mesh(
    merged,
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  mesh.matrixAutoUpdate = false;
  scene.add(mesh);
}
