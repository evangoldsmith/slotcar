// The Living Room itself: the plank floor, the rug the track sits on, and
// four walls with skirting and crown molding. The north wall has a window
// with a view and curtains, the west wall a framed poster, the east wall a
// door and the south wall an outlet. A wall hides itself whenever the camera
// is outside it, so every orbit and table-view angle can see in.

import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LivingRoomScenery, WallSide } from '../../sim/themes/livingRoomData';
import type { TrackData } from '../../sim/trackData';
import { roomHalfSize, worldRect } from './roomPlan';
import { canvasTexture, matte, part, put, shiny } from '../softShapes';

const WALL_THICKNESS = 1.4;
const SKIRTING_HEIGHT = 1.8;
const SKIRTING_DEPTH = 0.5;
const CROWN_HEIGHT = 1.2;
const CROWN_DEPTH = 0.8;
const RUG_THICKNESS = 0.25;
/** Fringe tassels along the rug's short sides: length, spacing, units. */
const FRINGE_LENGTH = 1.0;
const FRINGE_SPACING = 0.55;
/** Floor texture: rows of planks, and how often it repeats across the room. */
const PLANK_ROWS = 8;
const FLOOR_TEXTURE_REPEAT = 4;
const DOOR_WIDTH = 16;
const DOOR_HEIGHT = 32;
const POSTER_WIDTH = 17;
const POSTER_HEIGHT = 12.5;
const CURTAIN_FOLDS = 4;

export interface RoomShell {
  /** Hides each wall the camera is outside of; call before rendering with that camera. */
  hideWallsFrom(camera: THREE.Camera): void;
}

interface Wall {
  group: THREE.Group;
  /** A point on the wall's inner face and the direction into the room. */
  x: number;
  z: number;
  normalX: number;
  normalZ: number;
}

export function addRoomShell(
  scene: THREE.Scene,
  data: TrackData,
  room: LivingRoomScenery,
): RoomShell {
  const floorY = room.room.floorLevel;
  const half = roomHalfSize(data);
  addFloor(scene, room, half * 2, floorY);
  addRug(scene, data, room, floorY);
  const walls = addWalls(scene, room, half, floorY);
  const cameraPosition = new THREE.Vector3();
  return {
    hideWallsFrom(camera) {
      camera.getWorldPosition(cameraPosition);
      for (const wall of walls) {
        const inside =
          (cameraPosition.x - wall.x) * wall.normalX + (cameraPosition.z - wall.z) * wall.normalZ;
        wall.group.visible = inside > 0;
      }
    },
  };
}

function addFloor(scene: THREE.Scene, room: LivingRoomScenery, size: number, y: number): void {
  const tones = room.room.floorTones;
  const texture = canvasTexture(512, 512, (c, w, h) => {
    const rowHeight = h / PLANK_ROWS;
    for (let row = 0; row < PLANK_ROWS; row++) {
      const top = row * rowHeight;
      let x = -((row * 137) % 200);
      while (x < w) {
        const length = 160 + ((row * 53 + Math.abs(x)) % 120);
        c.fillStyle = tones[(row + Math.abs(x)) % tones.length];
        c.fillRect(x, top, length, rowHeight);
        // Grain: a few long wavy lines and a knot now and then.
        c.strokeStyle = 'rgba(90,50,20,0.10)';
        c.lineWidth = 1.5;
        for (let k = 0; k < 4; k++) {
          const gy = top + 10 + k * 13;
          c.beginPath();
          c.moveTo(x, gy);
          c.bezierCurveTo(x + length * 0.3, gy - 5, x + length * 0.6, gy + 7, x + length, gy);
          c.stroke();
        }
        if ((row + Math.abs(x)) % 3 === 0) {
          c.fillStyle = 'rgba(90,50,20,0.18)';
          c.beginPath();
          c.ellipse(x + length * 0.45, top + rowHeight * 0.55, 6, 3, 0, 0, Math.PI * 2);
          c.fill();
        }
        // The joint between planks.
        c.fillStyle = 'rgba(0,0,0,0.18)';
        c.fillRect(x, top, 2, rowHeight);
        x += length;
      }
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.fillRect(0, top + rowHeight - 2, w, 2);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(FLOOR_TEXTURE_REPEAT, FLOOR_TEXTURE_REPEAT);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshPhongMaterial({ map: texture, shininess: 18, specular: 0x222222 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  floor.receiveShadow = true;
  scene.add(floor);
}

function addRug(
  scene: THREE.Scene,
  data: TrackData,
  room: LivingRoomScenery,
  floorY: number,
): void {
  const { rug } = room;
  const area = worldRect(data, rug.rect);
  const texture = canvasTexture(1024, 820, (c, w, h) => {
    c.fillStyle = rug.color;
    c.fillRect(0, 0, w, h);
    // Woven texture: fine crossing threads.
    c.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h);
    c.fillStyle = 'rgba(0,0,0,0.05)';
    for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
    c.strokeStyle = rug.border;
    c.lineWidth = 12;
    c.strokeRect(26, 26, w - 52, h - 52);
    c.strokeStyle = rug.pattern;
    c.lineWidth = 6;
    c.strokeRect(52, 52, w - 104, h - 104);
    // A band of small diamonds along the long sides.
    c.fillStyle = rug.border;
    for (let x = 80; x < w - 60; x += 40) {
      for (const y of [44, h - 44]) {
        c.beginPath();
        c.moveTo(x, y - 6);
        c.lineTo(x + 10, y);
        c.lineTo(x, y + 6);
        c.lineTo(x - 10, y);
        c.fill();
      }
    }
    // A big faded diamond medallion in the middle.
    c.strokeStyle = 'rgba(246,239,224,0.35)';
    c.lineWidth = 5;
    for (const inset of [0, 40]) {
      c.beginPath();
      c.moveTo(w / 2, 120 + inset);
      c.lineTo(w - 160 - inset, h / 2);
      c.lineTo(w / 2, h - 120 - inset);
      c.lineTo(160 + inset, h / 2);
      c.closePath();
      c.stroke();
    }
  });
  const side = matte(new THREE.Color(rug.color).multiplyScalar(0.86));
  const top = new THREE.MeshLambertMaterial({ map: texture });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(area.width, RUG_THICKNESS, area.depth), [
    side,
    side,
    top,
    side,
    side,
    side,
  ]);
  slab.position.set(area.x, -RUG_THICKNESS / 2, area.z);
  slab.receiveShadow = true;
  scene.add(slab);
  if (!rug.fringe) return;
  const tassels: THREE.BufferGeometry[] = [];
  for (const edge of [-1, 1]) {
    const x = area.x + edge * (area.width / 2 + FRINGE_LENGTH / 2);
    for (let z = area.z - area.depth / 2 + 0.5; z < area.z + area.depth / 2; z += FRINGE_SPACING) {
      const tassel = new THREE.BoxGeometry(FRINGE_LENGTH, 0.08, 0.2);
      tassel.translate(x, floorY + 0.05, z);
      tassels.push(tassel);
    }
  }
  const fringe = new THREE.Mesh(mergeBufferGeometries(tassels), matte(rug.border));
  fringe.receiveShadow = true;
  scene.add(fringe);
}

/** Each wall's center offset and turn: local +z faces into the room. */
const WALL_PLACEMENT: Record<WallSide, { x: number; z: number; turn: number }> = {
  north: { x: 0, z: -1, turn: 0 },
  south: { x: 0, z: 1, turn: Math.PI },
  west: { x: -1, z: 0, turn: Math.PI / 2 },
  east: { x: 1, z: 0, turn: -Math.PI / 2 },
};

function addWalls(
  scene: THREE.Scene,
  room: LivingRoomScenery,
  half: number,
  floorY: number,
): Wall[] {
  const height = room.room.wallHeight;
  const wallMaterial = matte(room.room.wallColor);
  const trimMaterial = matte(room.room.skirting);
  const walls = new Map<WallSide, THREE.Group>();
  const list: Wall[] = [];
  for (const side of ['north', 'south', 'west', 'east'] as const) {
    const place = WALL_PLACEMENT[side];
    // North and south run past the corners to close them.
    const length = 2 * half + (place.z !== 0 ? 2 * WALL_THICKNESS : 0);
    const group = new THREE.Group();
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(length, height, WALL_THICKNESS),
      wallMaterial,
    );
    panel.receiveShadow = true;
    put(panel, 0, floorY + height / 2, 0, group);
    const trimLength = length - (place.z !== 0 ? 2 * WALL_THICKNESS : 0);
    const skirting = new THREE.Mesh(
      new THREE.BoxGeometry(trimLength, SKIRTING_HEIGHT, SKIRTING_DEPTH),
      trimMaterial,
    );
    put(skirting, 0, floorY + SKIRTING_HEIGHT / 2, WALL_THICKNESS / 2 + SKIRTING_DEPTH / 2, group);
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(trimLength, CROWN_HEIGHT, CROWN_DEPTH),
      trimMaterial,
    );
    put(crown, 0, floorY + height - CROWN_HEIGHT / 2, WALL_THICKNESS / 2 + CROWN_DEPTH / 2, group);
    const distance = half + WALL_THICKNESS / 2;
    group.position.set(place.x * distance, 0, place.z * distance);
    group.rotation.y = place.turn;
    scene.add(group);
    walls.set(side, group);
    list.push({
      group,
      x: place.x * half,
      z: place.z * half,
      normalX: -place.x,
      normalZ: -place.z,
    });
  }
  const wall = (side: WallSide) => walls.get(side) as THREE.Group;
  if (room.roomWindow) {
    addWindow(wall(room.roomWindow.wall), room.roomWindow, trimMaterial, floorY);
  }
  if (room.poster) addPoster(wall(room.poster.wall), room.poster, floorY);
  if (room.door) addDoor(wall(room.door.wall), room.door.offset, trimMaterial, floorY);
  addOutlet(wall('south'), trimMaterial, floorY);
  return list;
}

function addWindow(
  wall: THREE.Group,
  window: NonNullable<LivingRoomScenery['roomWindow']>,
  frame: THREE.Material,
  floorY: number,
): void {
  const { width, height } = window;
  const bottom = floorY + window.sill;
  const middle = bottom + height / 2 + 0.6;
  const view = canvasTexture(256, 200, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#8ccdf2');
    sky.addColorStop(1, '#dff3fb');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#b9dda0';
    c.beginPath();
    c.ellipse(200, h, 140, 70, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#9fd38a';
    c.beginPath();
    c.ellipse(50, h, 120, 50, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5f9e58';
    for (const [x, s] of [
      [120, 14],
      [140, 10],
      [220, 12],
    ]) {
      c.beginPath();
      c.arc(x, h - 34, s, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#ffffff';
    for (const [x, y, s] of [
      [170, 50, 30],
      [60, 36, 22],
    ]) {
      c.beginPath();
      c.ellipse(x, y, s, s * 0.33, 0, 0, Math.PI * 2);
      c.ellipse(x + s * 0.4, y - 6, s * 0.5, s * 0.3, 0, 0, Math.PI * 2);
      c.fill();
    }
  });
  put(
    new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: view }),
    ),
    0,
    middle,
    WALL_THICKNESS / 2 + 0.02,
    wall,
  );
  // Frame, mullions and a sill that sticks out a little.
  const bars: [number, number, number, number][] = [
    [width + 2, 1.2, 0, height / 2 + 0.6],
    [width + 2, 1.2, 0, -height / 2 - 0.6],
    [1.2, height + 2.4, -width / 2 - 0.6, 0],
    [1.2, height + 2.4, width / 2 + 0.6, 0],
    [0.6, height, 0, 0],
    [width, 0.6, 0, 0],
  ];
  for (const [w, h, x, y] of bars) {
    put(
      part(new THREE.BoxGeometry(w, h, 1.0), frame),
      x,
      middle + y,
      WALL_THICKNESS / 2 + 0.4,
      wall,
    );
  }
  put(
    part(new THREE.BoxGeometry(width + 4, 0.7, 2.4), frame),
    0,
    middle - height / 2 - 1.4,
    WALL_THICKNESS / 2 + 1.1,
    wall,
  );
  // Curtains: soft folds either side, slightly uneven, on a rod with finials.
  const curtain = matte(window.curtains);
  const shade = matte(new THREE.Color(window.curtains).multiplyScalar(0.85));
  const curtainHeight = height + 12;
  for (const side of [-1, 1]) {
    for (let k = 0; k < CURTAIN_FOLDS; k++) {
      const fold = part(
        new THREE.CylinderGeometry(0.9, 1.15 + (k % 2) * 0.15, curtainHeight, 10),
        k % 2 ? shade : curtain,
      );
      put(
        fold,
        side * (width / 2 + 3.5 + k * 1.5),
        middle + 6 - curtainHeight / 2 + height / 2 - 0.3,
        WALL_THICKNESS / 2 + 1.4 + (k % 2) * 0.3,
        wall,
      );
    }
  }
  const rodY = middle + height / 2 + 6.2;
  const wood = shiny(0x5b4636, 50);
  const rod = part(new THREE.CylinderGeometry(0.25, 0.25, width + 20, 8), wood);
  rod.rotation.z = Math.PI / 2;
  put(rod, 0, rodY, WALL_THICKNESS / 2 + 1.4, wall);
  for (const side of [-1, 1]) {
    put(
      part(new THREE.SphereGeometry(0.6, 10, 8), wood),
      side * (width / 2 + 10.4),
      rodY,
      WALL_THICKNESS / 2 + 1.4,
      wall,
    );
  }
}

function addPoster(
  wall: THREE.Group,
  poster: NonNullable<LivingRoomScenery['poster']>,
  floorY: number,
): void {
  const art = canvasTexture(256, 180, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#ffe066');
    sky.addColorStop(1, '#ffb547');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#4b5160';
    c.fillRect(0, 136, w, 44);
    c.fillStyle = '#ffffff';
    for (let x = 0; x < w; x += 40) c.fillRect(x, 156, 22, 4);
    // Speed lines behind the car.
    c.fillStyle = 'rgba(255,255,255,0.7)';
    for (const y of [96, 108, 120]) c.fillRect(6, y, 40, 3);
    c.fillStyle = '#ff5a4e';
    c.beginPath();
    c.moveTo(48, 130);
    c.lineTo(86, 100);
    c.lineTo(160, 96);
    c.lineTo(222, 128);
    c.lineTo(222, 136);
    c.lineTo(48, 136);
    c.closePath();
    c.fill();
    c.fillStyle = '#9fd9ff';
    c.fillRect(104, 104, 40, 14);
    c.fillStyle = '#1d2433';
    for (const x of [84, 186]) {
      c.beginPath();
      c.arc(x, 136, 16, 0, Math.PI * 2);
      c.fill();
    }
    c.font = 'italic 900 34px sans-serif';
    c.textAlign = 'center';
    c.fillText(poster.text, w / 2, 56);
  });
  const y = floorY + poster.height;
  put(
    part(new THREE.BoxGeometry(POSTER_WIDTH, POSTER_HEIGHT, 0.6), shiny(0x2b2f3a, 70)),
    poster.offset,
    y,
    WALL_THICKNESS / 2 + 0.3,
    wall,
  );
  put(
    new THREE.Mesh(
      new THREE.PlaneGeometry(POSTER_WIDTH - 1.5, POSTER_HEIGHT - 1.5),
      new THREE.MeshLambertMaterial({ map: art }),
    ),
    poster.offset,
    y,
    WALL_THICKNESS / 2 + 0.62,
    wall,
  );
}

function addDoor(wall: THREE.Group, offset: number, trim: THREE.Material, floorY: number): void {
  const z = WALL_THICKNESS / 2;
  put(
    part(new THREE.BoxGeometry(DOOR_WIDTH, DOOR_HEIGHT, 0.6), trim),
    offset,
    floorY + DOOR_HEIGHT / 2,
    z + 0.3,
    wall,
  );
  const leaf = matte(0xece4d6);
  put(
    part(new THREE.BoxGeometry(DOOR_WIDTH - 2, DOOR_HEIGHT - 1.5, 0.5), leaf),
    offset,
    floorY + (DOOR_HEIGHT - 1.5) / 2,
    z + 0.55,
    wall,
  );
  // Four raised panels.
  const panel = matte(0xf4eee2);
  for (const [px, py, h] of [
    [-3.2, 8, 11],
    [3.2, 8, 11],
    [-3.2, 22, 11],
    [3.2, 22, 11],
  ]) {
    put(part(new THREE.BoxGeometry(5, h, 0.3), panel), offset + px, floorY + py, z + 0.9, wall);
  }
  const brass = shiny(0xd9b45a, 90);
  put(
    part(new THREE.SphereGeometry(0.55, 12, 10), brass),
    offset - 5.5,
    floorY + 15,
    z + 1.4,
    wall,
  );
  put(
    part(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 12), brass),
    offset - 5.5,
    floorY + 15,
    z + 0.85,
    wall,
  ).rotation.x = Math.PI / 2;
}

function addOutlet(wall: THREE.Group, trim: THREE.Material, floorY: number): void {
  const z = WALL_THICKNESS / 2;
  put(part(new THREE.BoxGeometry(2.2, 1.4, 0.3), trim), -30, floorY + 3, z + 0.15, wall);
  const slot = matte(0x6b6b6b);
  for (const x of [-0.45, 0.45]) {
    put(
      new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.05), slot),
      -30 + x,
      floorY + 3,
      z + 0.32,
      wall,
    );
  }
}
