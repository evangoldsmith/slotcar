// Draws the plain city blocks around a street circuit's map (see
// src/sim/outskirts.ts) as two meshes for the whole city: every wall in one,
// tinted per building and tiled with a simple window, and every flat roof in
// the other. They cast no shadows, so thousands of them cost two draw calls.

import * as THREE from 'three';
import { outskirtBuildings, type OutskirtBuilding } from '../../sim/outskirts';
import type { TrackData } from '../../sim/trackData';

/** One window bay is this wide, units. */
const BAY_WIDTH = 2.5;
/** Roofs are the wall color darkened by this factor. */
const ROOF_SHADE = 0.82;

/** One white bay with a window; the wall color tints it. */
function windowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const x = canvas.getContext('2d');
  if (!x) throw new Error('2D canvas is not available');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 32, 32);
  x.fillStyle = '#e4e4e4';
  x.fillRect(0, 29, 32, 3);
  x.fillStyle = '#7d93a6';
  x.fillRect(10, 8, 12, 16);
  x.fillStyle = '#a9c4d6';
  x.fillRect(10, 8, 12, 5);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

interface Arrays {
  positions: number[];
  normals: number[];
  colors: number[];
  uvs: number[];
}

const emptyArrays = (): Arrays => ({ positions: [], normals: [], colors: [], uvs: [] });

/** Adds a quad given its four corners in order (x, y, z, u, v each). */
function quad(arrays: Arrays, corners: number[][], normal: number[], color: THREE.Color): void {
  for (const k of [0, 1, 2, 0, 2, 3]) {
    const [x, y, z, u, v] = corners[k];
    arrays.positions.push(x, y, z);
    arrays.normals.push(normal[0], normal[1], normal[2]);
    arrays.colors.push(color.r, color.g, color.b);
    arrays.uvs.push(u, v);
  }
}

function addBuilding(walls: Arrays, roofs: Arrays, building: OutskirtBuilding): void {
  const { at, minX, maxX, minZ, maxZ, height, floors } = building;
  const x0 = at.x + minX;
  const x1 = at.x + maxX;
  const z0 = at.z + minZ;
  const z1 = at.z + maxZ;
  const color = new THREE.Color(building.color);
  // Each face from its left to its right edge as seen from outside, with its outward normal.
  const faces: [number, number, number, number, number, number][] = [
    [x0, z1, x1, z1, 0, 1],
    [x1, z0, x0, z0, 0, -1],
    [x1, z1, x1, z0, 1, 0],
    [x0, z0, x0, z1, -1, 0],
  ];
  for (const [ax, az, bx, bz, nx, nz] of faces) {
    const bays = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / BAY_WIDTH));
    quad(
      walls,
      [
        [ax, 0, az, 0, 0],
        [bx, 0, bz, bays, 0],
        [bx, height, bz, bays, floors],
        [ax, height, az, 0, floors],
      ],
      [nx, 0, nz],
      color,
    );
  }
  quad(
    roofs,
    [
      [x0, height, z1, 0, 0],
      [x1, height, z1, 0, 0],
      [x1, height, z0, 0, 0],
      [x0, height, z0, 0, 0],
    ],
    [0, 1, 0],
    color.multiplyScalar(ROOF_SHADE),
  );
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

/** Adds the outskirts to the scene, if the track has them. */
export function addOutskirts(scene: THREE.Scene, data: TrackData): void {
  const buildings = outskirtBuildings(data);
  if (buildings.length === 0) return;
  const walls = emptyArrays();
  const roofs = emptyArrays();
  for (const building of buildings) addBuilding(walls, roofs, building);
  scene.add(
    meshOf(walls, new THREE.MeshLambertMaterial({ map: windowTexture(), vertexColors: true })),
    meshOf(roofs, new THREE.MeshLambertMaterial({ vertexColors: true })),
  );
}
