// The town's buildings. Walls carry a facade texture, one bay every 2 units
// across and one per floor: colored wall, dark shutters, a white-framed
// window with mullions and a glass highlight, a sill shadow and a window box
// of flowers. Flat roofs get a parapet rim, an AC unit and a water tank
// (unless a stand or fans use the roof); pitched roofs are terracotta hips.
// Doors with brass handles and striped awnings face the circuit. The hotel
// adds its sign on the roof edge and an entrance canopy. Rooftop fans stand
// along the edge nearest the road. Walls of one color share one mesh, and
// every plain-colored detail goes into one more, so the whole town is a
// handful of draw calls.

import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../sim/rng';
import type { Track } from '../../sim/track';
import { withinTunnel } from '../../sim/pathTrack';
import type { TrackData, TunnelData } from '../../sim/trackData';
import { TUNNEL_WALL_THICKNESS } from '../tunnel';
import { townBuildings, type TownBuilding } from '../../sim/town';
import { createBatches } from './batches';
import { createColorBatch, type ColorBatch } from './colorBatch';
import type { FanSpot } from './fans';
import { stripeMaterial } from './townProps';

const TOWN_SEED = 31;
/** Facade bays: one every this many units across a wall. */
const BAY_WIDTH = 2;
/** Roofs are the wall color darkened by this factor. */
const ROOF_SHADE = 0.86;
const PITCHED_ROOF_COLOR = 0xc8623d;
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

/** Rooftop fans: their row in from the roof edge, spacing along it and chance a spot is taken, units. */
const ROOF_FAN_ROWS = [0.6];
const ROOF_FAN_SPACING = 0.8;
const ROOF_FAN_FILL = 0.75;
/** Fans keep this far from the roof's corners, units. */
const ROOF_FAN_END_MARGIN = 0.6;

/** Doors and awnings keep this far beyond a tunnel's outer wall face, units. */
const TUNNEL_DOOR_GAP = 0.2;
const tunnelReach = (tunnel: TunnelData) =>
  tunnel.halfWidth + TUNNEL_WALL_THICKNESS + AWNING.depth + TUNNEL_DOOR_GAP;

const facadeTextures = new Map<string, THREE.CanvasTexture>();

/** One bay of wall, tiled across each face. */
function facadeTexture(color: string): THREE.CanvasTexture {
  const cached = facadeTextures.get(color);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 80;
  const x = canvas.getContext('2d');
  if (!x) throw new Error('2D canvas is not available');
  x.fillStyle = color;
  x.fillRect(0, 0, 128, 80);
  x.fillStyle = 'rgba(0,0,0,0.07)';
  x.fillRect(0, 74, 128, 6);
  // Shutters.
  x.fillStyle = 'rgba(0,0,0,0.16)';
  x.fillRect(24, 14, 12, 50);
  x.fillRect(92, 14, 12, 50);
  // Frame, glass, highlight, mullions.
  x.fillStyle = '#ffffff';
  x.fillRect(38, 12, 52, 54);
  x.fillStyle = '#93cbe6';
  x.fillRect(42, 16, 44, 46);
  x.fillStyle = 'rgba(255,255,255,0.45)';
  x.beginPath();
  x.moveTo(46, 58);
  x.lineTo(70, 18);
  x.lineTo(78, 18);
  x.lineTo(54, 58);
  x.fill();
  x.fillStyle = '#ffffff';
  x.fillRect(62, 16, 4, 46);
  x.fillRect(42, 37, 44, 3);
  // Sill shadow and a window box of flowers.
  x.fillStyle = 'rgba(0,0,0,0.18)';
  x.fillRect(34, 66, 60, 4);
  x.fillStyle = '#4f8a3c';
  x.fillRect(40, 66, 48, 6);
  for (let i = 0; i < 6; i++) {
    x.fillStyle = i % 2 ? '#ff7a8a' : '#ffd23f';
    x.fillRect(42 + i * 8, 63, 4, 4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  facadeTextures.set(color, texture);
  return texture;
}

/** The four walls of a building as quads, with UVs counting bays across and floors up. */
function wallGeometry(building: TownBuilding): THREE.BufferGeometry {
  const { at, minX, maxX, minZ, maxZ, height, floors } = building;
  const x0 = at.x + minX;
  const x1 = at.x + maxX;
  const z0 = at.z + minZ;
  const z1 = at.z + maxZ;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  // Each face from its left to its right edge as seen from outside, with its outward normal.
  const faces: [number, number, number, number, number, number][] = [
    [x0, z1, x1, z1, 0, 1],
    [x1, z0, x0, z0, 0, -1],
    [x1, z1, x1, z0, 1, 0],
    [x0, z0, x0, z1, -1, 0],
  ];
  for (const [ax, az, bx, bz, nx, nz] of faces) {
    const width = Math.hypot(bx - ax, bz - az);
    const bays = Math.max(1, Math.round(width / BAY_WIDTH));
    const corners = [
      [ax, 0, az, 0, 0],
      [bx, 0, bz, bays, 0],
      [bx, height, bz, bays, floors],
      [ax, height, az, 0, floors],
    ];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [px, py, pz, u, v] = corners[k];
      positions.push(px, py, pz);
      normals.push(nx, 0, nz);
      uvs.push(u, v);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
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
  building: TownBuilding,
  roofColor: THREE.Color,
  clutter: boolean,
): void {
  const { at, minX, maxX, minZ, maxZ, height } = building;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const cx = at.x + (minX + maxX) / 2;
  const cz = at.z + (minZ + maxZ) / 2;
  if (building.roof === 'pitched') {
    const rise = Math.min(ROOF_MAX_RISE, ROOF_RISE_SHARE * Math.min(width, depth));
    const hip = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(cx, height + rise / 2, cz),
      new THREE.Quaternion(),
      new THREE.Vector3(width + ROOF_OVERHANG, rise, depth + ROOF_OVERHANG),
    );
    details.add(hip, PITCHED_ROOF_COLOR, matrix);
    hip.dispose();
    return;
  }
  // The roof slab, then the parapet rim on top of the walls.
  details.box(width, 0.04, depth, roofColor, cx, height - 0.02, cz);
  const y = height + PARAPET.height / 2;
  const t = PARAPET.thickness;
  details.box(width, PARAPET.height, t, roofColor, cx, y, at.z + minZ + t / 2);
  details.box(width, PARAPET.height, t, roofColor, cx, y, at.z + maxZ - t / 2);
  details.box(t, PARAPET.height, depth, roofColor, at.x + minX + t / 2, y, cz);
  details.box(t, PARAPET.height, depth, roofColor, at.x + maxX - t / 2, y, cz);
  if (!clutter) return;
  details.box(1.0, 0.6, 0.8, AC_COLOR, cx - width * 0.2, height + 0.3, cz + depth * 0.15);
  const tank = new THREE.CylinderGeometry(0.45, 0.45, 0.9, 10);
  details.add(
    tank,
    TANK_COLOR,
    new THREE.Matrix4().makeTranslation(cx + width * 0.22, height + 0.45, cz - depth * 0.15),
  );
  tank.dispose();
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
  const wallsByColor = new Map<string, THREE.BufferGeometry[]>();
  const fans: FanSpot[] = [];
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const position = new THREE.Vector3();

  buildings.forEach((building, index) => {
    const list = wallsByColor.get(building.color) ?? [];
    list.push(wallGeometry(building));
    wallsByColor.set(building.color, list);
    const roofColor = new THREE.Color(building.color).multiplyScalar(ROOF_SHADE);
    const roofBusy = standRoofs.has(index) || fanRoofs.has(index);
    addRoof(details, building, roofColor, !roofBusy);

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

  for (const [color, geometries] of wallsByColor) {
    const texture = facadeTexture(color);
    // All of this color's walls in one mesh.
    const merged = mergeBufferGeometries(geometries);
    for (const g of geometries) g.dispose();
    if (!merged) continue;
    const walls = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ map: texture }));
    walls.castShadow = walls.receiveShadow = true;
    scene.add(walls);
  }
  const detailMesh = details.build();
  if (detailMesh) scene.add(detailMesh);
  awnings.addTo(scene);
  return fans;
}
