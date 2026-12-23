// Summit's cable car: a station in the valley and one near the top, towers
// between them, two sagging cables and a line of cabins going up one side
// and down the other.

import * as THREE from 'three';
import type { Site } from '../../sim/site';
import type { HeightField } from '../../sim/terrain';
import { createColorBatch } from './colorBatch';
import { shapeMaterial, shapeOf } from './shapes';

/** The valley and summit stations, world. */
const VALLEY = { x: 74, z: 52 };
const SUMMIT = { x: 12, z: -66 };
const TOWERS = 5;
const TOWER_HEIGHT = 10.5;
/** Towers stand at least this far from the middle of any road, and take this much room, units. */
const TOWER_ROAD_GAP = 6;
const TOWER_ROOM = 0.6;
/** A tower in the way moves along the line in steps this big, as a share of the line. */
const TOWER_STEP = 0.004;
/** Half the distance between the up and down cables, units. */
const HALF_GAP = 1.2;
const CABINS = 12;
/** Cabins move this share of the whole loop per second. */
const SPEED = 0.012;
/** Cables sag this much between towers, units. */
const SAG = 0.9;
const CABIN_COLORS = [0xd9473a, 0xe9b92c, 0x2f6fe0, 0xe6e2d6];

function cabin(): THREE.BufferGeometry {
  return shapeOf([
    { geometry: new THREE.BoxGeometry(0.05, 1.1, 0.05), color: 0x3a4152, at: [0, -0.5, 0] },
    { geometry: new THREE.BoxGeometry(0.4, 0.1, 0.16), color: 0x3a4152, at: [0, 0, 0] },
    {
      geometry: new THREE.BoxGeometry(1.25, 0.42, 1.0),
      color: 0xdadada,
      top: 0xffffff,
      at: [0, -2.0, 0],
    },
    { geometry: new THREE.BoxGeometry(1.2, 0.55, 0.95), color: 0x4d6f84, at: [0, -1.55, 0] },
    { geometry: new THREE.BoxGeometry(1.3, 0.14, 1.05), color: 0xffffff, at: [0, -1.22, 0] },
    ...[-0.6, 0.6].flatMap((x) =>
      [-0.46, 0.46].map((z) => ({
        geometry: new THREE.BoxGeometry(0.07, 0.6, 0.07),
        color: 0xffffff,
        at: [x, -1.55, z] as const,
      })),
    ),
  ]);
}

export function addCableCar(
  scene: THREE.Scene,
  ground: HeightField,
  site: Site,
): (time: number) => void {
  const dx = SUMMIT.x - VALLEY.x;
  const dz = SUMMIT.z - VALLEY.z;
  const length = Math.hypot(dx, dz);
  const along = { x: dx / length, z: dz / length };
  const across = { x: -along.z, z: along.x };
  const turn = Math.atan2(along.x, along.z);
  const batch = createColorBatch();

  // Cable heights at each support: the stations, then the towers.
  const supports = Array.from({ length: TOWERS + 2 }, (_, k) => {
    const station = k === 0 || k === TOWERS + 1;
    const even = k / (TOWERS + 1);
    let t = even;
    if (!station) {
      // The nearest spot along the line that is clear of the road, the crowds and everything else.
      for (let step = 0; step * TOWER_STEP < 0.5 / (TOWERS + 1); step++) {
        const spot = [1, -1]
          .map((side) => even + side * step * TOWER_STEP)
          .find((share) => {
            const [px, pz] = [VALLEY.x + dx * share, VALLEY.z + dz * share];
            return site.roadDistance(px, pz) >= TOWER_ROAD_GAP && site.isFree(px, pz, TOWER_ROOM);
          });
        if (spot !== undefined) {
          t = spot;
          break;
        }
      }
    }
    const x = VALLEY.x + dx * t;
    const z = VALLEY.z + dz * t;
    if (!station) site.claim(x, z, TOWER_ROOM);
    const foot = ground(x, z);
    return { t, x, z, foot, top: foot + (station ? 3.6 : TOWER_HEIGHT), station };
  });
  for (const s of supports) {
    if (s.station) {
      batch.box(5, 0.5, 6, 0x8d8b84, s.x, s.foot + 0.1, s.z, turn);
      for (const [u, v] of [
        [-2.2, -2.6],
        [2.2, -2.6],
        [-2.2, 2.6],
        [2.2, 2.6],
      ]) {
        const x = s.x + across.x * u + along.x * v;
        const z = s.z + across.z * u + along.z * v;
        batch.box(0.3, 4.6, 0.3, 0x7a4f2f, x, s.foot + 2.3, z, turn);
      }
      batch.box(5.4, 0.3, 6.6, 0xc23a2c, s.x, s.foot + 4.75, s.z, turn);
      batch.box(5, 0.24, 6.1, 0xbcc6d3, s.x, s.foot + 5, s.z, turn);
      batch.box(
        1.4,
        2.2,
        1.2,
        0xe6e1d4,
        s.x + across.x * 1.5,
        s.foot + 1.4,
        s.z + across.z * 1.5,
        turn,
      );
      continue;
    }
    const height = s.top - s.foot;
    batch.add(
      new THREE.CylinderGeometry(0.16, 0.34, height + 0.6, 8),
      0x8b919d,
      new THREE.Matrix4().makeTranslation(s.x, s.foot + height / 2 - 0.3, s.z),
    );
    batch.box(HALF_GAP * 2 + 0.7, 0.18, 0.24, 0x8b919d, s.x, s.top + 0.12, s.z, turn);
    for (const side of [-1, 1]) {
      const x = s.x + across.x * side * HALF_GAP;
      const z = s.z + across.z * side * HALF_GAP;
      batch.box(0.14, 0.14, 1.1, 0x3a4152, x, s.top + 0.02, z, turn);
    }
  }
  const structure = batch.build();
  if (structure) scene.add(structure);

  /** Height of the cable at a share of the way up. */
  const cableAt = (t: number) => {
    let span = 0;
    while (span < TOWERS && t > supports[span + 1].t) span++;
    const from = supports[span];
    const to = supports[span + 1];
    const local = Math.min(1, Math.max(0, (t - from.t) / (to.t - from.t)));
    return from.top + (to.top - from.top) * local - Math.sin(local * Math.PI) * SAG;
  };
  const place = (t: number, side: number) =>
    new THREE.Vector3(
      VALLEY.x + dx * t + across.x * side * HALF_GAP,
      cableAt(t),
      VALLEY.z + dz * t + across.z * side * HALF_GAP,
    );
  for (const side of [-1, 1]) {
    const points = Array.from({ length: 73 }, (_, k) => place(k / 72, side));
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 144, 0.035, 4),
      new THREE.MeshLambertMaterial({ color: 0x2b303b }),
    );
    scene.add(cable);
  }
  const cabins = new THREE.InstancedMesh(cabin(), shapeMaterial(), CABINS);
  cabins.castShadow = true;
  cabins.frustumCulled = false;
  for (let i = 0; i < CABINS; i++) {
    cabins.setColorAt(i, new THREE.Color(CABIN_COLORS[i % CABIN_COLORS.length]));
  }
  scene.add(cabins);
  const matrix = new THREE.Matrix4();
  return (time) => {
    for (let i = 0; i < CABINS; i++) {
      const round = (Math.max(0, time) * SPEED + i / CABINS) % 1;
      const [t, side] = round < 0.5 ? [round * 2, 1] : [2 - round * 2, -1];
      const p = place(Math.min(0.9999, t), side);
      cabins.setMatrixAt(i, matrix.makeRotationY(turn).setPosition(p.x, p.y, p.z));
    }
    cabins.instanceMatrix.needsUpdate = true;
  };
}
