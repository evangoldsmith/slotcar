// Pinewood's lake: rippling water inside a sandy, pebbled shore, reeds and
// lily pads at its edge, a jetty, two rowboats, a family of ducks swimming
// round it and a swim raft.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import type { Lake } from '../../sim/scenery';
import { byDetail } from '../detail';
import { groundMaterial, sandTexture } from '../textures/ground';
import { createColorBatch } from './colorBatch';
import { leafTint, plant } from './foliage';
import { addCopies, standing, type Copy } from './instances';
import { bladeMaterial, shapeMaterial, shapeOf } from './shapes';
import { createWater } from './water';

const LAKE_SEED = 83;
/** Water and shore sit just above the grass so they never flicker, units. */
const WATER_LIFT = 0.02;
const SHORE_LIFT = 0.014;
/** Draws water and shore in front of the grass even from far away, where the small lift is lost. */
const above = (step: number) => ({
  polygonOffset: true,
  polygonOffsetFactor: -step,
  polygonOffsetUnits: -4 * step,
});
/** The shore reaches this far past the water, and both outlines wander by up to this share. */
const SHORE_WIDTH = 0.95;
const WANDER = 0.035;
const OUTLINE_POINTS = 72;

/** Bob height and rate, units and bobs per second. */
const BOB_HEIGHT = 0.05;
const BOB_RATE = 0.4;
/** Ducks swim round the lake at this share of its radii, radians per second. */
const DUCK_PATH = 0.62;
const DUCK_SPEED = 0.07;

/** The lake's outline grown by `extra` units, a little uneven. */
function outline(lake: Lake, extra: number): THREE.Vector2[] {
  return Array.from({ length: OUTLINE_POINTS }, (_, k) => {
    const a = (k / OUTLINE_POINTS) * Math.PI * 2;
    const r = 1 + Math.sin(a * 3 + 1) * WANDER + Math.sin(a * 7) * WANDER * 0.4;
    return new THREE.Vector2(
      Math.cos(a) * (lake.radiusX * r + extra),
      -Math.sin(a) * (lake.radiusZ * r + extra),
    );
  });
}

function boat(hull: number, trim: number): THREE.BufferGeometry {
  return shapeOf([
    {
      geometry: new THREE.CylinderGeometry(0.62, 0.4, 0.42, 8, 1),
      color: hull,
      at: [0, 0.14, 0],
      scale: [1, 1, 2.1],
    },
    {
      geometry: new THREE.CylinderGeometry(0.66, 0.64, 0.07, 8, 1),
      color: trim,
      at: [0, 0.37, 0],
      scale: [1, 1, 2.08],
    },
    {
      geometry: new THREE.CylinderGeometry(0.52, 0.5, 0.06, 8),
      color: 0x6f4d33,
      at: [0, 0.385, 0],
      scale: [1, 1, 2.05],
    },
    { geometry: new THREE.BoxGeometry(1.0, 0.05, 0.24), color: 0xb98a55, at: [0, 0.45, 0.3] },
    { geometry: new THREE.BoxGeometry(0.8, 0.05, 0.2), color: 0xb98a55, at: [0, 0.45, -0.6] },
    {
      geometry: new THREE.CylinderGeometry(0.025, 0.025, 1.9, 4),
      color: 0xc9a06a,
      at: [0.62, 0.42, 0.1],
      turn: [Math.PI / 2, 0, 0.12],
    },
    {
      geometry: new THREE.CylinderGeometry(0.025, 0.025, 1.9, 4),
      color: 0xc9a06a,
      at: [-0.62, 0.42, 0.1],
      turn: [Math.PI / 2, 0, -0.12],
    },
  ]);
}

const duck = () =>
  shapeOf([
    {
      geometry: new THREE.SphereGeometry(0.17, 7, 5),
      color: 0xcfcabd,
      top: 0xe2ded2,
      at: [0, 0.08, 0],
      scale: [0.85, 0.7, 1.35],
    },
    {
      geometry: new THREE.ConeGeometry(0.08, 0.16, 5),
      color: 0xe2ded2,
      at: [0, 0.16, 0.22],
      turn: [0.7, 0, 0],
    },
    { geometry: new THREE.SphereGeometry(0.09, 7, 5), color: 0x2f7d4f, at: [0, 0.28, -0.16] },
    { geometry: new THREE.BoxGeometry(0.07, 0.03, 0.1), color: 0xe59a2e, at: [0, 0.27, -0.27] },
  ]);

/** Adds the lake; returns its animation step. */
export function addLakeside(scene: THREE.Scene, lake: Lake): (time: number) => void {
  const random = createRng(LAKE_SEED);
  const flatShape = (points: THREE.Vector2[], material: THREE.Material, lift: number) => {
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(points)), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(lake.center.x, lift, lake.center.z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  const shoreMaterial = groundMaterial(
    {
      map: sandTexture(0x9c8a63),
      tile: 5,
      dark: [0.82, 0.8, 0.76],
      light: [1.05, 1.02, 0.98],
      patch: 14,
    },
    above(1),
  );
  flatShape(outline(lake, SHORE_WIDTH), shoreMaterial, SHORE_LIFT);
  const water = createWater({ color: 0x4fa3c0, deep: 0x2c7496, tile: 7 }, above(2));
  flatShape(outline(lake, 0), water.material, WATER_LIFT);

  /** A point on the shoreline's angle `a`, `share` of the way out from the middle. */
  const at = (a: number, share: number, extra = 0) => ({
    x: lake.center.x + Math.cos(a) * (lake.radiusX * share + extra),
    z: lake.center.z + Math.sin(a) * (lake.radiusZ * share + extra),
  });
  const reeds: Copy[] = [];
  const cattails: Copy[] = [];
  const pads: Copy[] = [];
  const stones: Copy[] = [];
  const count = byDetail(1, 0.5);
  for (let clump = 0; clump < 11 * count; clump++) {
    const middle = random() * Math.PI * 2;
    for (let k = 0; k < 9; k++) {
      const p = at(middle + (random() - 0.5) * 0.34, 0.95 + random() * 0.06);
      const size = 1.6 + random() * 1.6;
      reeds.push({ matrix: standing(p.x, 0, p.z, random() * 6, size), tint: leafTint(random) });
      if (k % 3 === 0)
        cattails.push({ matrix: standing(p.x, 0, p.z, random() * 6, 0.8 + random() * 0.5) });
    }
    for (let k = 0; k < 5; k++) {
      const p = at(middle + (random() - 0.5) * 0.4, 0.7 + random() * 0.18);
      pads.push({
        matrix: standing(p.x, WATER_LIFT + 0.03, p.z, random() * 6, 0.7 + random() * 0.7),
      });
    }
  }
  for (let k = 0; k < 70 * count; k++) {
    const p = at(random() * Math.PI * 2, 1, 0.1 + random() * 0.7);
    stones.push({
      matrix: standing(p.x, 0, p.z, random() * 6, 0.3 + random() * 0.55),
      tint: leafTint(random),
    });
  }
  const solid = shapeMaterial();
  addCopies(scene, plant('tallTuft'), bladeMaterial(), reeds);
  addCopies(
    scene,
    shapeOf([
      {
        geometry: new THREE.CylinderGeometry(0.012, 0.016, 1.1, 3),
        color: 0x6d8a45,
        at: [0, 0.55, 0],
      },
      {
        geometry: new THREE.CylinderGeometry(0.04, 0.04, 0.24, 5),
        color: 0x5d3c22,
        at: [0, 1.08, 0],
      },
    ]),
    solid,
    cattails,
    { castShadow: true },
  );
  addCopies(
    scene,
    shapeOf([
      {
        geometry: new THREE.CylinderGeometry(0.3, 0.3, 0.02, 9, 1, false, 0.4, 5.6),
        color: 0x4c8a3f,
        top: 0x67a34e,
      },
      {
        geometry: new THREE.ConeGeometry(0.1, 0.12, 6),
        color: 0xd98bab,
        top: 0xe8c9d4,
        at: [0.08, 0.06, 0.05],
      },
    ]),
    solid,
    pads,
  );
  addCopies(scene, plant('stoneB'), solid, stones, { receiveShadow: true });

  // The jetty, on the south shore, with a boat tied up.
  const jetty = createColorBatch();
  const foot = at(Math.PI * 0.36, 1, 0.6);
  const inward = Math.atan2(lake.center.x - foot.x, lake.center.z - foot.z);
  const along = (d: number, side = 0) => ({
    x: foot.x + Math.sin(inward) * d + Math.cos(inward) * side,
    z: foot.z + Math.cos(inward) * d - Math.sin(inward) * side,
  });
  for (let k = 0; k < 13; k++) {
    const p = along(k * 0.28);
    jetty.box(1.0, 0.06, 0.24, k % 3 ? 0xa57c50 : 0x94704a, p.x, 0.3, p.z, inward);
  }
  for (const d of [0.2, 1.7, 3.3]) {
    for (const side of [-0.45, 0.45]) {
      const p = along(d, side);
      jetty.box(0.1, 0.75, 0.1, 0x7a5a3a, p.x, 0.2, p.z, inward);
    }
  }
  const raft = at(3.6, 0.35);
  jetty.box(1.7, 0.16, 1.7, 0xb08758, raft.x, 0.1, raft.z, 0.4);
  jetty.box(0.08, 1.2, 0.08, 0xe9e4d8, raft.x, 0.7, raft.z);
  jetty.box(0.5, 0.3, 0.02, 0xe8493c, raft.x + 0.27, 1.15, raft.z);
  const wood = jetty.build();
  if (wood) scene.add(wood);

  const tied = along(2.6, 1.15);
  const rowing = at(5.2, 0.45);
  const boats = [
    { mesh: new THREE.Mesh(boat(0xe6e1d4, 0xd9473a), solid), ...tied, turn: inward },
    { mesh: new THREE.Mesh(boat(0x3f86a8, 0xe9e4d6), solid), ...rowing, turn: 0.9 },
  ];
  for (const b of boats) {
    b.mesh.position.set(b.x, 0, b.z);
    b.mesh.rotation.y = b.turn;
    b.mesh.castShadow = b.mesh.receiveShadow = true;
    scene.add(b.mesh);
  }
  const birds = new THREE.InstancedMesh(duck(), shapeMaterial(), 6);
  birds.frustumCulled = false;
  birds.castShadow = true;
  scene.add(birds);

  return (time) => {
    water.update(time);
    boats.forEach((b, i) => {
      const beat = time * BOB_RATE * Math.PI * 2 + i * 2;
      b.mesh.position.y = Math.sin(beat) * BOB_HEIGHT - 0.03;
      b.mesh.rotation.z = Math.sin(beat + 1) * 0.04;
    });
    for (let i = 0; i < birds.count; i++) {
      // One leads and the rest follow in a line, weaving a little.
      const a = time * DUCK_SPEED - i * 0.1 - (i > 0 ? 0.05 : 0);
      const wide = DUCK_PATH + Math.sin(a * 5) * 0.05;
      const p = at(a, wide);
      const next = at(a + 0.02, wide);
      const turn = Math.atan2(p.x - next.x, p.z - next.z);
      birds.setMatrixAt(
        i,
        standing(
          p.x,
          WATER_LIFT + Math.sin(time * 2 + i) * 0.015,
          p.z,
          turn,
          i === 0 ? 1.35 : 0.85,
        ),
      );
    }
    birds.instanceMatrix.needsUpdate = true;
  };
}
