// The plain city around a street circuit's map: every outskirt building the
// sim lists, on a slab of sidewalk among asphalt streets with parked cars
// and trees. Walls carry windows and balconies tinted by the building's
// color; roofs are tiled hips or flat with a rim and whatever stands on
// them. Drawn as a handful of meshes, far cheaper than the real town.

import * as THREE from 'three';
import { chunked } from '../chunks';
import { createRng } from '../../sim/rng';
import { outskirtBuildings, type OutskirtBuilding } from '../../sim/outskirts';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import { byDetail } from '../detail';
import { outskirtTexture, roofTileTexture } from '../textures/facades';
import { groundMaterial, pavingTexture } from '../textures/ground';
import { asphaltTexture } from '../textures/street';
import { addCopies, standing, type Copy } from './instances';
import { shapeMaterial, shapeOf } from './shapes';
import { CAR_COLORS } from './woodsProps';

/** Four window bays (one picture) are this wide, units. */
const PICTURE_WIDTH = 7.2;
/** Flat roofs are the wall color darkened by this factor; walls lean this far toward stone. */
const ROOF_SHADE = 0.6;
const STONE_SHARE = 0.38;
const STONE = new THREE.Color(0xd8cdb8);
/** Sidewalk around each building, units. */
const SIDEWALK = 0.9;
/** This share of the low buildings have a tiled roof. */
const TILED_SHARE = 0.5;
const TILED_MAX_FLOORS = 6;
/** Trees, cars and roof clutter only this far from the middle, units. */
const DETAIL_REACH = 170;
/** Flat roofs have a raised rim only this far from the middle, units. */
const RIM_REACH = 300;
/** Streets are drawn this far out, units. */
const STREET_REACH = 1300;
const SEED = 71;
/** The far city is drawn in squares this wide, units. */
const OUTSKIRT_CHUNK = 170;

interface Arrays {
  positions: number[];
  normals: number[];
  colors: number[];
  uvs: number[];
}

const emptyArrays = (): Arrays => ({ positions: [], normals: [], colors: [], uvs: [] });

/** Adds a flat face given its corners in order (x, y, z, u, v each). */
function face(arrays: Arrays, corners: number[][], normal: number[], color: THREE.Color): void {
  for (let k = 1; k + 1 < corners.length; k++) {
    for (const [x, y, z, u, v] of [corners[0], corners[k], corners[k + 1]]) {
      arrays.positions.push(x, y, z);
      arrays.normals.push(normal[0], normal[1], normal[2]);
      arrays.colors.push(color.r, color.g, color.b);
      arrays.uvs.push(u, v);
    }
  }
}

function addWalls(walls: Arrays, building: OutskirtBuilding, color: THREE.Color): void {
  const { at, minX, maxX, minZ, maxZ, height, floors } = building;
  const [x0, x1, z0, z1] = [at.x + minX, at.x + maxX, at.z + minZ, at.z + maxZ];
  // Each face from its left to its right edge as seen from outside, with its outward normal.
  for (const [ax, az, bx, bz, nx, nz] of [
    [x0, z1, x1, z1, 0, 1],
    [x1, z0, x0, z0, 0, -1],
    [x1, z1, x1, z0, 1, 0],
    [x0, z0, x0, z1, -1, 0],
  ]) {
    const pictures =
      Math.max(1, Math.round((Math.hypot(bx - ax, bz - az) / PICTURE_WIDTH) * 4)) / 4;
    face(
      walls,
      [
        [ax, 0, az, 0, 0],
        [bx, 0, bz, pictures, 0],
        [bx, height, bz, pictures, floors],
        [ax, height, az, 0, floors],
      ],
      [nx, 0, nz],
      color,
    );
  }
}

/** Four tiled slopes up to a ridge along the longer side. */
function addTiledRoof(tiles: Arrays, building: OutskirtBuilding, tint: THREE.Color): void {
  const { at, minX, maxX, minZ, maxZ, height } = building;
  const [hw, hd] = [(maxX - minX) / 2 + 0.3, (maxZ - minZ) / 2 + 0.3];
  const [cx, cz] = [at.x + (minX + maxX) / 2, at.z + (minZ + maxZ) / 2];
  const rise = Math.min(hw, hd) * 0.52;
  const ridge = Math.abs(hw - hd);
  const [rx, rz] = hw >= hd ? [ridge, 0] : [0, ridge];
  const c = (sx: number, sz: number) => new THREE.Vector3(cx + sx * hw, height, cz + sz * hd);
  const a = new THREE.Vector3(cx - rx, height + rise, cz - rz);
  const b = new THREE.Vector3(cx + rx, height + rise, cz + rz);
  const slopes =
    hw >= hd
      ? [
          [c(-1, 1), c(1, 1), b, a],
          [c(1, -1), c(-1, -1), a, b],
          [c(1, 1), c(1, -1), b],
          [c(-1, -1), c(-1, 1), a],
        ]
      : [
          [c(1, 1), c(1, -1), a, b],
          [c(-1, -1), c(-1, 1), b, a],
          [c(-1, 1), c(1, 1), b],
          [c(1, -1), c(-1, -1), a],
        ];
  for (const points of slopes) {
    const right = points[1].clone().sub(points[0]).normalize();
    const normal = right.clone().cross(points[2].clone().sub(points[0])).normalize();
    const up = normal.clone().cross(right);
    face(
      tiles,
      points.map((p) => {
        const from = p.clone().sub(points[0]);
        return [p.x, p.y, p.z, from.dot(right) / 3, from.dot(up) / 3];
      }),
      normal.toArray(),
      tint,
    );
  }
}

function meshOf(arrays: Arrays, material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(arrays.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(arrays.normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(arrays.colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(arrays.uvs, 2));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/** Asphalt over all the land around the map's square. */
function addStreets(scene: THREE.Scene, data: TrackData): void {
  const land = data.scenery.town?.land.polygon ?? [];
  const reach = STREET_REACH;
  const clamp = (v: number) => Math.min(reach, Math.max(-reach, v));
  const outline = land.map((p) => {
    const w = mapToWorld(data, p);
    return new THREE.Vector2(clamp(w.x), -clamp(w.z));
  });
  const shape = new THREE.Shape(outline);
  const size = data.map.size;
  // Inside the square the town has its own paving; its sea side is left alone.
  const hole = [
    [1, 1],
    [size - 32, 1],
    [size - 32, 596],
    [size - 82, 646],
    [472, 651],
    [298, 672],
    [298, size - 1],
    [1, size - 1],
  ].map(([x, y]) => {
    const w = mapToWorld(data, [Math.min(size - 1, x), Math.min(size - 1, y)]);
    return new THREE.Vector2(w.x, -w.z);
  });
  shape.holes.push(new THREE.Path(hole));
  const streets = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    groundMaterial(
      {
        map: asphaltTexture(),
        tile: 5,
        dark: [0.86, 0.86, 0.88],
        light: [1.12, 1.1, 1.06],
        patch: 60,
      },
      { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 },
    ),
  );
  streets.rotation.x = -Math.PI / 2;
  streets.position.y = 0.012;
  streets.receiveShadow = true;
  scene.add(streets);
}

/** Adds the outskirts to the scene, if the track has them. */
export function addOutskirts(scene: THREE.Scene, data: TrackData): void {
  const buildings = outskirtBuildings(data);
  if (buildings.length === 0) return;
  const random = createRng(SEED);
  const rimReach = byDetail(RIM_REACH, DETAIL_REACH);
  const walls = emptyArrays();
  const roofs = emptyArrays();
  const tiles = emptyArrays();
  const slabs: Copy[] = [];
  const trees: Copy[] = [];
  const cars: Copy[] = [];
  const clutter: Copy[] = [];
  const rims: Copy[] = [];
  for (const building of buildings) {
    const { at, minX, maxX, minZ, maxZ, height, floors } = building;
    const color = new THREE.Color(building.color).lerp(STONE, STONE_SHARE);
    addWalls(walls, building, color);
    const [w, d] = [maxX - minX, maxZ - minZ];
    const [cx, cz] = [at.x + (minX + maxX) / 2, at.z + (minZ + maxZ) / 2];
    slabs.push({ matrix: standing(cx, 0, cz, 0, [w + SIDEWALK * 2, 1, d + SIDEWALK * 2]) });
    const tiled = random() < TILED_SHARE && floors <= TILED_MAX_FLOORS;
    const near = Math.hypot(cx, cz) < DETAIL_REACH;
    if (tiled) {
      addTiledRoof(tiles, building, new THREE.Color().setScalar(0.82 + random() * 0.3));
    } else {
      const [x0, x1, z0, z1] = [at.x + minX, at.x + maxX, at.z + minZ, at.z + maxZ];
      face(
        roofs,
        [
          [x0, height, z1, 0, 0],
          [x1, height, z1, 0, 0],
          [x1, height, z0, 0, 0],
          [x0, height, z0, 0, 0],
        ],
        [0, 1, 0],
        color.clone().multiplyScalar(ROOF_SHADE),
      );
      if (Math.hypot(cx, cz) < rimReach) {
        rims.push({ matrix: standing(cx, height, cz, 0, [w, 1, d]), tint: color });
      }
      if (near) {
        const count = 1 + Math.floor(random() * 3);
        for (let k = 0; k < count; k++) {
          clutter.push({
            matrix: standing(
              cx + (random() - 0.5) * (w - 2),
              height,
              cz + (random() - 0.5) * (d - 2),
              Math.floor(random() * 4) * (Math.PI / 2),
              0.8 + random() * 0.6,
            ),
          });
        }
      }
    }
    if (!near) continue;
    // Along the street side: trees on the sidewalk and cars at the curb.
    for (const side of [-1, 1]) {
      for (let x = -w / 2 + 1; x < w / 2; x += 2.6) {
        const pick = random();
        const px = cx + x;
        if (pick < 0.24) {
          const size = 0.55 + random() * 0.3;
          trees.push({
            matrix: standing(px, 0.05, cz + side * (d / 2 + 0.55), random() * 6, size),
            tint: new THREE.Color().setScalar(0.86 + random() * 0.24),
          });
        } else if (pick > 0.62) {
          cars.push({
            matrix: standing(
              px,
              0.02,
              cz + side * (d / 2 + SIDEWALK + 0.42),
              Math.PI / 2 + (side > 0 ? Math.PI : 0),
              0.74,
            ),
            tint: new THREE.Color(CAR_COLORS[Math.floor(random() * CAR_COLORS.length)]),
          });
        }
      }
    }
  }
  addStreets(scene, data);
  scene.add(
    chunked(
      meshOf(walls, new THREE.MeshLambertMaterial({ map: outskirtTexture(), vertexColors: true })),
      OUTSKIRT_CHUNK,
    ),
    meshOf(roofs, new THREE.MeshLambertMaterial({ vertexColors: true })),
    chunked(
      meshOf(tiles, new THREE.MeshLambertMaterial({ map: roofTileTexture(), vertexColors: true })),
      OUTSKIRT_CHUNK,
    ),
  );
  const far = { cell: 220 };
  const slab = new THREE.BoxGeometry(1, 0.1, 1).translate(0, 0.02, 0);
  addCopies(
    scene,
    slab,
    groundMaterial({
      map: pavingTexture(0x8d8370, 8),
      tile: 4,
      dark: [0.9, 0.9, 0.92],
      light: [1.08, 1.06, 1.02],
      patch: 40,
    }),
    slabs,
    { cell: 420, receiveShadow: true },
  );
  // A raised rim round a flat roof, stretched to fit.
  const rim = shapeOf(
    [
      [0, 0.495, 1, 0.01],
      [0, -0.495, 1, 0.01],
      [0.495, 0, 0.01, 1],
      [-0.495, 0, 0.01, 1],
    ].map(([x, z, w, d]) => ({
      geometry: new THREE.BoxGeometry(w + 0.01, 0.35, d + 0.01),
      color: 0xe4e0d8,
      at: [x, 0.17, z] as const,
    })),
  );
  addCopies(scene, rim, shapeMaterial(), rims, { cell: 420 });
  const things = shapeOf([
    { geometry: new THREE.BoxGeometry(1.1, 0.6, 0.8), color: 0xb9bdc2, at: [0, 0.3, 0] },
    { geometry: new THREE.BoxGeometry(0.7, 0.04, 0.5), color: 0x4a505e, at: [0, 0.62, 0] },
    {
      geometry: new THREE.CylinderGeometry(0.4, 0.4, 0.8, 10),
      color: 0x9aa3ae,
      at: [1.2, 0.7, 0.2],
    },
    { geometry: new THREE.ConeGeometry(0.46, 0.24, 10), color: 0x7f8792, at: [1.2, 1.2, 0.2] },
    {
      geometry: new THREE.CylinderGeometry(0.02, 0.02, 1.8, 4),
      color: 0x8d949e,
      at: [-0.9, 0.9, 0.3],
    },
  ]);
  addCopies(scene, things, shapeMaterial(), clutter, far);
  const tree = shapeOf([
    {
      geometry: new THREE.CylinderGeometry(0.14, 0.2, 1.7, 4, 1, true),
      color: 0x6d4b33,
      at: [0, 0.8, 0],
    },
    {
      geometry: new THREE.IcosahedronGeometry(1.35, 0),
      color: 0x33713a,
      top: 0x7fb14f,
      at: [0, 2.6, 0],
      rough: 0.12,
    },
    {
      geometry: new THREE.IcosahedronGeometry(0.9, 0),
      color: 0x33713a,
      top: 0x7fb14f,
      at: [0.6, 2.2, 0.5],
      rough: 0.1,
    },
  ]);
  addCopies(scene, tree, shapeMaterial(), trees, far);
  const car = shapeOf([
    {
      geometry: new THREE.BoxGeometry(1.24, 0.42, 2.5),
      color: 0xdadada,
      top: 0xffffff,
      at: [0, 0.47, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.62, 0.88, 0.42, 4),
      color: 0x3c4653,
      at: [0, 0.88, 0.12],
      turn: [0, Math.PI / 4, 0],
      scale: [0.92, 1, 1.24],
    },
    { geometry: new THREE.BoxGeometry(0.84, 0.05, 1.04), color: 0xffffff, at: [0, 1.1, 0.12] },
    { geometry: new THREE.BoxGeometry(1.26, 0.3, 1.9), color: 0x1f2126, at: [0, 0.2, 0] },
  ]);
  if (byDetail(true, false)) addCopies(scene, car, shapeMaterial(), cars, far);
}
