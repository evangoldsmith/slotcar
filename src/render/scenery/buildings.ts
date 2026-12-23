// The town's buildings. Walls carry painted fronts, one bay every 2 units:
// shops and doors at street level, windows with shutters and flowers above
// (textures/facades.ts). Sides near the road have iron balconies, some with
// people on them. Flat roofs get a cornice and whatever roofs collect
// (unless a stand or fans use them); pitched roofs are tiled hips with
// chimneys. Doors and striped awnings face the circuit. The hotel adds its
// sign on the roof edge and an entrance canopy. Rooftop fans stand along the
// edge nearest the road. Walls of one color share two meshes, and every
// plain-colored detail goes into one more.

import * as THREE from 'three';
import { chunked } from '../chunks';
import { createRng } from '../../sim/rng';
import type { Track } from '../../sim/track';
import { withinTunnel } from '../../sim/pathTrack';
import type { TrackData, TunnelData } from '../../sim/trackData';
import { TUNNEL_WALL_THICKNESS } from '../tunnel';
import { townBuildings, type TownBuilding } from '../../sim/town';
import { groundFloorTexture, roofTileTexture, upperFloorTexture } from '../textures/facades';
import { gravelTexture, groundMaterial } from '../textures/ground';
import { createBatches } from './batches';
import { createColorBatch, type ColorBatch } from './colorBatch';
import type { FanSpot } from './fans';
import { stripeMaterial } from './townProps';

const TOWN_SEED = 31;
/** Balconies, cornices and roof clutter are drawn in squares this wide, units. */
const DETAIL_CHUNK = 34;
/** Facade bays: one every this many units across a wall. */
const BAY_WIDTH = 2;
/** One picture of roof tiles covers this much roof, units. */
const ROOF_TILE = 2.4;
/** Balconies: how far they stand out, how near the road a wall must be to have them, units, and the share with people. */
const BALCONY_DEPTH = 0.55;
const BALCONY_REACH = 11;
const BALCONY_FAN_SHARE = 0.55;
const IRON = 0x2f3646;
/** Hip roofs overhang the walls by this much and rise at most this high, or this share of the shorter side, units. */
const ROOF_OVERHANG = 0.3;
const ROOF_MAX_RISE = 2.2;
const ROOF_RISE_SHARE = 0.35;
const PARAPET = { height: 0.3, thickness: 0.25 };
const AC_COLOR = 0xb7bdc6;
const TANK_COLOR = 0x9aa0a8;

const DOOR_COLOR = 0x6b4a35;
const HANDLE_COLOR = 0xffd23f;
const DOOR = { width: 0.8, height: 1.05, depth: 0.08 };
/** Faces up to this wide get one door, up to the next two, wider three, units. */
const ONE_DOOR_FACE = 5;
const TWO_DOOR_FACE = 9;
const AWNING = { width: 1.5, depth: 0.7, thickness: 0.1, height: 1.22, tilt: 0.25 };

const SIGN = { width: 8, height: 2, lift: 1.1, barHeight: 0.2 };
const CANOPY = { width: 3, depth: 1.6, thickness: 0.12, height: 1.5 };

/** Rooftop fans: their rows in from the roof edge, spacing along it and chance a spot is taken, units. */
const ROOF_FAN_ROWS = [0.55, 1.25, 1.95];
const ROOF_FAN_SPACING = 0.64;
const ROOF_FAN_FILL = 0.75;
/** Fans keep this far from the roof's corners, units. */
const ROOF_FAN_END_MARGIN = 0.6;

/** Doors and awnings keep this far beyond a tunnel's outer wall face, units. */
const TUNNEL_DOOR_GAP = 0.2;
const tunnelReach = (tunnel: TunnelData) =>
  tunnel.halfWidth + TUNNEL_WALL_THICKNESS + AWNING.depth + TUNNEL_DOOR_GAP;

interface Quads {
  positions: number[];
  normals: number[];
  uvs: number[];
}
const emptyQuads = (): Quads => ({ positions: [], normals: [], uvs: [] });

function geometryOf({ positions, normals, uvs }: Quads): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

/** A building's four sides: each from its left to its right edge as seen from outside, with its outward normal. */
function facesOf({ at, minX, maxX, minZ, maxZ }: TownBuilding) {
  const x0 = at.x + minX;
  const x1 = at.x + maxX;
  const z0 = at.z + minZ;
  const z1 = at.z + maxZ;
  return [
    { ax: x0, az: z1, bx: x1, bz: z1, nx: 0, nz: 1 },
    { ax: x1, az: z0, bx: x0, bz: z0, nx: 0, nz: -1 },
    { ax: x1, az: z1, bx: x1, bz: z0, nx: 1, nz: 0 },
    { ax: x0, az: z0, bx: x0, bz: z1, nx: -1, nz: 0 },
  ];
}

/** Adds the walls: the street level to `street`, the floors above to `upper`. Pictures are two bays wide. */
function addWalls(building: TownBuilding, street: Quads, upper: Quads): void {
  const { height, floors } = building;
  const first = height / floors;
  for (const { ax, az, bx, bz, nx, nz } of facesOf(building)) {
    const bays = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / BAY_WIDTH)) / 2;
    const quad = (into: Quads, y0: number, y1: number, v0: number, v1: number) => {
      const corners = [
        [ax, y0, az, 0, v0],
        [bx, y0, bz, bays, v0],
        [bx, y1, bz, bays, v1],
        [ax, y1, az, 0, v1],
      ];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [x, y, z, u, v] = corners[k];
        into.positions.push(x, y, z);
        into.normals.push(nx, 0, nz);
        into.uvs.push(u, v);
      }
    };
    quad(street, 0, first, 0, 1);
    if (floors > 1) quad(upper, first, height, 0, floors - 1);
  }
}

/** Balconies on every other bay of the sides near the road, some with people on them. */
function addBalconies(
  details: ColorBatch,
  building: TownBuilding,
  track: Track,
  random: () => number,
  fans: FanSpot[],
): void {
  const { height, floors } = building;
  if (floors < 2) return;
  const storey = height / floors;
  for (const { ax, az, bx, bz, nx, nz } of facesOf(building)) {
    const length = Math.hypot(bx - ax, bz - az);
    const bays = Math.max(1, Math.round(length / BAY_WIDTH));
    const middle = { x: (ax + bx) / 2, z: (az + bz) / 2 };
    const near = track.centerline.some(
      (p, i) =>
        i % 12 === 0 && Math.hypot(p.x - middle.x, p.z - middle.z) < BALCONY_REACH + length / 2,
    );
    if (!near) continue;
    const turn = nx === 0 ? 0 : Math.PI / 2;
    for (let floor = 1; floor < floors; floor++) {
      for (let k = floor % 2; k < bays; k += 2) {
        if (random() < 0.25) continue;
        const t = (k + 0.5) / bays;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        const y = floor * storey + 0.08;
        const at = (out: number, side: number): [number, number] => [
          x + nx * out + (nx === 0 ? side : 0),
          z + nz * out + (nx === 0 ? 0 : side),
        ];
        const box = (
          w: number,
          h: number,
          d: number,
          color: number,
          out: number,
          side: number,
          lift: number,
        ) => {
          const [px, pz] = at(out, side);
          details.box(w, h, d, color, px, y + lift, pz, turn);
        };
        const w = BAY_WIDTH * 0.74;
        box(w, 0.07, BALCONY_DEPTH, 0xd4cfc2, BALCONY_DEPTH / 2, 0, 0);
        box(w, 0.035, 0.035, IRON, BALCONY_DEPTH - 0.02, 0, 0.44);
        for (let b = 0; b <= 8; b++)
          box(0.022, 0.42, 0.022, IRON, BALCONY_DEPTH - 0.02, (b / 8 - 0.5) * w, 0.23);
        for (const side of [-1, 1])
          box(0.03, 0.035, BALCONY_DEPTH, IRON, BALCONY_DEPTH / 2, (side * w) / 2, 0.44);
        if (random() < 0.5) {
          box(w * 0.9, 0.1, 0.1, 0x8a5b3a, BALCONY_DEPTH + 0.03, 0, 0.38);
          for (let f = 0; f < 6; f++)
            box(
              0.13,
              0.11,
              0.12,
              [0xe2506a, 0x4f8f45, 0xf2bf2e][f % 3],
              BALCONY_DEPTH + 0.03,
              (f / 5 - 0.5) * w * 0.82,
              0.47,
            );
        }
        if (random() < BALCONY_FAN_SHARE) {
          for (const side of random() < 0.5 ? [-0.3, 0.3] : [0]) {
            const [px, pz] = at(BALCONY_DEPTH * 0.45, side);
            fans.push({ x: px, y: y + 0.04, z: pz, facing: Math.atan2(-nx, -nz) });
          }
        }
      }
    }
  }
}

/** Outward direction of the face nearest the circuit, and that face's length. */
function faceTowardTrack(building: TownBuilding, track: Track) {
  let best = Infinity;
  let dx = 0;
  let dz = 0;
  for (let i = 0; i < track.centerline.length; i += 8) {
    const ex = track.centerline[i].x - building.at.x;
    const ez = track.centerline[i].z - building.at.z;
    const d = ex * ex + ez * ez;
    if (d < best) {
      best = d;
      dx = ex;
      dz = ez;
    }
  }
  const width = building.maxX - building.minX;
  const depth = building.maxZ - building.minZ;
  // Faces along x (north or south) when the road lies more that way, else east or west.
  const alongX = Math.abs(dz) >= Math.abs(dx);
  const sign = Math.sign(alongX ? dz : dx) || 1;
  return {
    alongX,
    sign,
    length: alongX ? width : depth,
    /** Distance from the middle to that face, units. */
    reach: alongX ? depth / 2 : width / 2,
    out: alongX ? { x: 0, z: sign } : { x: sign, z: 0 },
  };
}

function addRoof(
  details: ColorBatch,
  tiles: Quads,
  building: TownBuilding,
  flats: Quads,
  clutter: boolean,
  random: () => number,
): void {
  const { at, minX, maxX, minZ, maxZ, height } = building;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const cx = at.x + (minX + maxX) / 2;
  const cz = at.z + (minZ + maxZ) / 2;
  const trim = new THREE.Color(building.color).multiplyScalar(0.98);
  if (building.roof === 'pitched') {
    // A hipped roof: four tiled slopes up to a ridge along the longer side.
    const rise = Math.min(ROOF_MAX_RISE, ROOF_RISE_SHARE * Math.min(width, depth));
    const [hw, hd] = [width / 2 + ROOF_OVERHANG, depth / 2 + ROOF_OVERHANG];
    const ridge = Math.max(0, Math.abs(hw - hd));
    const top = [-1, 1].map((side) =>
      hw >= hd
        ? new THREE.Vector3(cx + side * ridge, height + rise, cz)
        : new THREE.Vector3(cx, height + rise, cz + side * ridge),
    );
    const corner = (sx: number, sz: number) =>
      new THREE.Vector3(cx + sx * hw, height, cz + sz * hd);
    const slope = (points: THREE.Vector3[]) => {
      const normal = points[1]
        .clone()
        .sub(points[0])
        .cross(points[2].clone().sub(points[0]))
        .normalize();
      const right = points[1].clone().sub(points[0]).normalize();
      const up = normal.clone().cross(right);
      for (let k = 1; k + 1 < points.length; k++) {
        for (const p of [points[0], points[k], points[k + 1]]) {
          const from = p.clone().sub(points[0]);
          tiles.positions.push(p.x, p.y, p.z);
          tiles.normals.push(normal.x, normal.y, normal.z);
          tiles.uvs.push(from.dot(right) / ROOF_TILE, from.dot(up) / ROOF_TILE);
        }
      }
    };
    const [a, b] = top;
    if (hw >= hd) {
      slope([corner(-1, 1), corner(1, 1), b, a]);
      slope([corner(1, -1), corner(-1, -1), a, b]);
      slope([corner(1, 1), corner(1, -1), b]);
      slope([corner(-1, -1), corner(-1, 1), a]);
    } else {
      slope([corner(1, 1), corner(1, -1), a, b]);
      slope([corner(-1, -1), corner(-1, 1), b, a]);
      slope([corner(-1, 1), corner(1, 1), b]);
      slope([corner(1, -1), corner(-1, -1), a]);
    }
    details.box(
      width + ROOF_OVERHANG * 2,
      0.12,
      depth + ROOF_OVERHANG * 2,
      0xd8d2c4,
      cx,
      height - 0.05,
      cz,
    );
    for (const side of [-0.3, 0.26]) {
      const [x, z] = hw >= hd ? [cx + side * width, cz + 0.5] : [cx + 0.5, cz + side * depth];
      details.box(0.5, 1.1, 0.5, 0xb06a4a, x, height + rise * 0.75, z);
      details.box(0.62, 0.12, 0.62, 0xd8d2c4, x, height + rise * 0.75 + 0.6, z);
      for (const pot of [-0.12, 0.12])
        details.box(0.13, 0.24, 0.13, 0x9a5236, x + pot, height + rise * 0.75 + 0.76, z);
    }
    return;
  }
  // The roof slab, then the parapet rim on top of the walls under a pale cornice.
  const [hw, hd] = [width / 2, depth / 2];
  for (const [sx, sz] of [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    flats.positions.push(cx + sx * hw, height, cz + sz * hd);
    flats.normals.push(0, 1, 0);
    flats.uvs.push(0, 0);
  }
  const y = height + PARAPET.height / 2;
  const t = PARAPET.thickness;
  for (const side of [-1, 1]) {
    details.box(width, PARAPET.height, t, trim, cx, y, cz + side * (depth / 2 - t / 2));
    details.box(t, PARAPET.height, depth, trim, cx + side * (width / 2 - t / 2), y, cz);
    details.box(
      width + 0.2,
      0.1,
      t + 0.16,
      0xe4dfd2,
      cx,
      height + PARAPET.height,
      cz + side * (depth / 2 - t / 2 + 0.05),
    );
    details.box(
      t + 0.16,
      0.1,
      depth + 0.2,
      0xe4dfd2,
      cx + side * (width / 2 - t / 2 + 0.05),
      height + PARAPET.height,
      cz,
    );
  }
  if (!clutter) return;
  // What a flat roof collects: vents, air conditioning, a water tank, aerials, a door and a little garden.
  const spot = (u: number, v: number): [number, number] => [
    cx + (u - 0.5) * (width - 1.6),
    cz + (v - 0.5) * (depth - 1.6),
  ];
  const units = Math.min(7, Math.max(2, Math.round((width * depth) / 46)));
  for (let k = 0; k < units; k++) {
    const [x, z] = spot((k + 0.3 + random() * 0.4) / units, random());
    const kind = random();
    if (kind < 0.4) {
      details.box(1.0, 0.55, 0.8, AC_COLOR, x, height + 0.3, z);
      details.box(0.7, 0.05, 0.55, 0x4a505e, x, height + 0.59, z);
    } else if (kind < 0.62) {
      for (const lx of [-0.3, 0.3])
        for (const lz of [-0.3, 0.3])
          details.box(0.06, 0.6, 0.06, 0x5b6272, x + lx, height + 0.3, z + lz);
      details.add(
        new THREE.CylinderGeometry(0.5, 0.5, 0.9, 12),
        TANK_COLOR,
        new THREE.Matrix4().makeTranslation(x, height + 1.02, z),
      );
      details.add(
        new THREE.ConeGeometry(0.56, 0.3, 12),
        0x7f8792,
        new THREE.Matrix4().makeTranslation(x, height + 1.6, z),
      );
    } else if (kind < 0.8) {
      details.box(1.7, 0.2, 1.0, 0x7a5236, x, height + 0.1, z);
      for (let f = 0; f < 5; f++) {
        details.add(
          new THREE.IcosahedronGeometry(0.24 + random() * 0.1, 0),
          [0x4f8f45, 0x6aa650, 0x3f7a3e][f % 3],
          new THREE.Matrix4().makeTranslation(
            x - 0.65 + f * 0.32,
            height + 0.34,
            z + (random() - 0.5) * 0.4,
          ),
        );
      }
    } else {
      details.box(1.2, 1.15, 1.3, trim, x, height + 0.55, z);
      details.box(1.35, 0.1, 1.45, 0xe4dfd2, x, height + 1.15, z);
      details.box(0.55, 0.85, 0.05, 0x5b3a26, x, height + 0.42, z + 0.66);
    }
  }
  const [ax, az] = spot(random(), random());
  details.box(0.04, 1.6, 0.04, 0xb7bdc6, ax, height + 0.8, az);
  for (const lift of [1.2, 1.4, 1.55])
    details.box(0.7 - lift * 0.2, 0.03, 0.03, 0xb7bdc6, ax, height + lift, az);
}

function hotelSign(text: string, background: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(SIGN.width, SIGN.height),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), side: THREE.DoubleSide }),
  );
}

/**
 * Builds the town's buildings and returns the fans standing on their roofs.
 * `standRoofs` are buildings whose roofs carry a grandstand (no clutter there).
 */
export function addBuildings(
  scene: THREE.Scene,
  track: Track,
  data: TrackData,
  standRoofs: ReadonlySet<number>,
): FanSpot[] {
  const town = data.scenery.town;
  if (!town) return [];
  const random = createRng(TOWN_SEED);
  const buildings = townBuildings(data);
  const fanRoofs = new Set(town.rooftopFans);
  const details = createColorBatch();
  const awnings = createBatches();
  const awningMaterials = town.awningColors.map((c) => stripeMaterial(c));
  const awningBox = new THREE.BoxGeometry(AWNING.width, AWNING.thickness, AWNING.depth);
  const wallsByColor = new Map<string, { street: Quads; upper: Quads }>();
  const tiles = emptyQuads();
  const flats = emptyQuads();
  const fans: FanSpot[] = [];
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const position = new THREE.Vector3();

  buildings.forEach((building, index) => {
    const walls = wallsByColor.get(building.color) ?? { street: emptyQuads(), upper: emptyQuads() };
    addWalls(building, walls.street, walls.upper);
    wallsByColor.set(building.color, walls);
    addBalconies(details, building, track, random, fans);
    const roofBusy = standRoofs.has(index) || fanRoofs.has(index);
    addRoof(details, tiles, building, flats, !roofBusy, random);

    // Doors, handles and awnings on the face nearest the circuit.
    const face = faceTowardTrack(building, track);
    const doors = face.length > TWO_DOOR_FACE ? 3 : face.length > ONE_DOOR_FACE ? 2 : 1;
    const awningMaterial = awningMaterials[Math.floor(random() * awningMaterials.length)];
    // Turn that lays a box's local x along the face.
    const turn = face.alongX ? 0 : Math.PI / 2;
    for (let k = 0; k < doors; k++) {
      const t = ((k + 0.5) / doors - 0.5) * face.length;
      const px = building.at.x + (face.alongX ? t : face.out.x * (face.reach + DOOR.depth / 2));
      const pz = building.at.z + (face.alongX ? face.out.z * (face.reach + DOOR.depth / 2) : t);
      // A face against the tunnel's wall has no door: its awning would poke inside.
      if (data.tunnel && withinTunnel(data, { x: px, z: pz }, tunnelReach(data.tunnel))) continue;
      details.box(DOOR.width, DOOR.height, DOOR.depth, DOOR_COLOR, px, DOOR.height / 2, pz, turn);
      const side = face.alongX ? { x: 1, z: 0 } : { x: 0, z: 1 };
      details.box(
        0.15,
        0.12,
        0.1,
        HANDLE_COLOR,
        px + side.x * 0.25 + face.out.x * 0.05,
        0.55,
        pz + side.z * 0.25 + face.out.z * 0.05,
        turn,
      );
      // The awning juts out over the door, its outer edge tipped down.
      position.set(
        px + (face.out.x * AWNING.depth) / 2,
        AWNING.height,
        pz + (face.out.z * AWNING.depth) / 2,
      );
      const tilt = AWNING.tilt * (face.alongX ? face.sign : -face.sign);
      euler.set(face.alongX ? tilt : 0, 0, face.alongX ? 0 : tilt);
      matrix.compose(position, quaternion.setFromEuler(euler), one);
      awnings.add(awningBox, awningMaterial, matrix);
    }

    if (building.isHotel && town.hotel) {
      // The sign stands on the roof edge facing the circuit, on a bar.
      const sign = hotelSign(town.hotel.sign, town.hotel.signColor);
      const edge = face.reach - 0.4;
      sign.position.set(
        building.at.x + face.out.x * edge,
        building.height + SIGN.lift,
        building.at.z + face.out.z * edge,
      );
      sign.rotation.y = Math.atan2(face.out.x, face.out.z);
      scene.add(sign);
      details.box(
        SIGN.width + 0.4,
        SIGN.barHeight,
        SIGN.barHeight,
        town.hotel.signColor,
        sign.position.x,
        building.height + 0.05,
        sign.position.z,
        turn,
      );
      for (const end of [-1, 1]) {
        const along = (end * SIGN.width) / 2.5;
        details.box(
          0.12,
          SIGN.lift,
          0.12,
          town.hotel.signColor,
          sign.position.x + (face.alongX ? along : 0),
          building.height + SIGN.lift / 2,
          sign.position.z + (face.alongX ? 0 : along),
        );
      }
      // An entrance canopy over the middle door.
      const canopyOut = face.reach + CANOPY.depth / 2;
      const cx = building.at.x + face.out.x * canopyOut;
      const cz = building.at.z + face.out.z * canopyOut;
      details.box(
        face.alongX ? CANOPY.width : CANOPY.depth,
        CANOPY.thickness,
        face.alongX ? CANOPY.depth : CANOPY.width,
        town.hotel.signColor,
        cx,
        CANOPY.height,
        cz,
      );
      for (const end of [-1, 1]) {
        const along = (end * (CANOPY.width - 0.2)) / 2;
        const tip = face.reach + CANOPY.depth - 0.1;
        details.box(
          0.08,
          CANOPY.height,
          0.08,
          0xffffff,
          building.at.x + (face.alongX ? along : face.out.x * tip),
          CANOPY.height / 2,
          building.at.z + (face.alongX ? face.out.z * tip : along),
        );
      }
    }

    if (fanRoofs.has(index) && building.roof === 'flat') {
      const half = face.length / 2 - ROOF_FAN_END_MARGIN;
      const facing = Math.atan2(-face.out.x, -face.out.z);
      for (const row of ROOF_FAN_ROWS) {
        const inset = face.reach - PARAPET.thickness - row;
        for (let t = -half; t <= half; t += ROOF_FAN_SPACING) {
          if (random() >= ROOF_FAN_FILL) continue;
          fans.push({
            x: building.at.x + (face.alongX ? t : face.out.x * inset),
            y: building.height,
            z: building.at.z + (face.alongX ? face.out.z * inset : t),
            facing,
          });
        }
      }
    }
  });

  const surface = (quads: Quads, map: THREE.Texture) => {
    if (quads.positions.length === 0) return;
    const mesh = new THREE.Mesh(geometryOf(quads), new THREE.MeshLambertMaterial({ map }));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  };
  for (const [color, { street, upper }] of wallsByColor) {
    surface(street, groundFloorTexture(color));
    surface(upper, upperFloorTexture(color));
  }
  surface(tiles, roofTileTexture());
  // Flat roofs: pale gravel, a shade warmer and cooler from place to place.
  const flat = new THREE.Mesh(
    geometryOf(flats),
    groundMaterial({
      map: gravelTexture(0x9a9284),
      tile: 5,
      dark: [0.84, 0.83, 0.84],
      light: [1.06, 1.02, 0.96],
      patch: 24,
    }),
  );
  flat.receiveShadow = true;
  scene.add(flat);
  const detailMesh = details.build();
  if (detailMesh) scene.add(chunked(detailMesh, DETAIL_CHUNK));
  awnings.addTo(scene);
  return fans;
}
