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
import { createRng } from '../../sim/rng';
import { canvasTexture, fuse, matte, part, put, shiny } from '../softShapes';
import { boardsTexture, cloth, grained, rugTexture, wallpaperTexture } from '../textures/interior';
import { addWallDecor } from './wallDecor';
import { gardenView } from './windowView';

const WALL_THICKNESS = 1.4;
const SKIRTING_HEIGHT = 1.8;
const SKIRTING_DEPTH = 0.5;
const CROWN_HEIGHT = 1.2;
const CROWN_DEPTH = 0.8;
const RUG_THICKNESS = 0.25;
/** Fringe tassels along the rug's short sides: length, spacing, units. */
const FRINGE_LENGTH = 1.2;
const FRINGE_SPACING = 0.5;
const FRINGE_SEED = 631;
/** One picture of floorboards covers this much floor, units. */
const FLOOR_TILE = 30;
/** One picture of wallpaper covers this much wall, units. */
const WALLPAPER_TILE = 6.4;
/** Panelling covers the walls up to this height, units, one panel about this wide. */
const PANEL_HEIGHT = 12;
const PANEL_WIDTH = 9.5;
const DOOR_WIDTH = 16;
const DOOR_HEIGHT = 32;
const POSTER_WIDTH = 17;
const POSTER_HEIGHT = 12.5;
const CURTAIN_FOLDS = 6;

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
  const geometry = new THREE.PlaneGeometry(size, size);
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * size) / FLOOR_TILE, (uv.getY(i) * size) / FLOOR_TILE);
  }
  const floor = new THREE.Mesh(
    geometry,
    new THREE.MeshPhongMaterial({
      map: boardsTexture(room.room.floorTones),
      shininess: 34,
      specular: 0x1c1a16,
    }),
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
  const side = cloth(new THREE.Color(rug.color).multiplyScalar(0.6));
  // The pattern is one big picture; the weave repeats over it, so it stays crisp up close.
  const top = grained(
    new THREE.MeshLambertMaterial({ map: rugTexture(rug.color, rug.border, rug.pattern) }),
    'carpet',
    1.9,
  );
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
  // Tassels: a knot at the rug's edge and three strands, none quite straight.
  const random = createRng(FRINGE_SEED);
  const pieces: THREE.BufferGeometry[] = [];
  for (const edge of [-1, 1]) {
    const x = area.x + (edge * area.width) / 2;
    for (let z = area.z - area.depth / 2 + 0.3; z < area.z + area.depth / 2; z += FRINGE_SPACING) {
      pieces.push(
        new THREE.BoxGeometry(0.22, 0.16, 0.22).translate(x + edge * 0.1, floorY + 0.1, z),
      );
      for (const strand of [-0.09, 0, 0.09]) {
        const long = FRINGE_LENGTH * (0.75 + random() * 0.4);
        const piece = new THREE.BoxGeometry(long, 0.05, 0.06);
        piece.translate(edge * (long / 2 + 0.15), 0, 0);
        piece.rotateY((random() - 0.5) * 0.4 - edge * strand * 1.4);
        pieces.push(piece.translate(x, floorY + 0.05 + random() * 0.03, z + strand));
      }
    }
  }
  const fringe = new THREE.Mesh(
    mergeBufferGeometries(pieces),
    matte(new THREE.Color(rug.border).multiplyScalar(0.74)),
  );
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
  const trimMaterial = matte(new THREE.Color(room.room.skirting).multiplyScalar(0.93));
  const walls = new Map<WallSide, THREE.Group>();
  const list: Wall[] = [];
  for (const side of ['north', 'south', 'west', 'east'] as const) {
    const place = WALL_PLACEMENT[side];
    // North and south run past the corners to close them.
    const length = 2 * half + (place.z !== 0 ? 2 * WALL_THICKNESS : 0);
    const group = new THREE.Group();
    const paper = new THREE.BoxGeometry(length, height, WALL_THICKNESS);
    const uv = paper.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (uv.getX(i) * length) / WALLPAPER_TILE, (uv.getY(i) * height) / WALLPAPER_TILE);
    }
    const panel = new THREE.Mesh(
      paper,
      new THREE.MeshLambertMaterial({ map: wallpaperTexture(room.room.wallColor) }),
    );
    panel.receiveShadow = true;
    put(panel, 0, floorY + height / 2, 0, group);
    const trimLength = length - (place.z !== 0 ? 2 * WALL_THICKNESS : 0);
    const skirting = new THREE.Mesh(
      new THREE.BoxGeometry(trimLength, SKIRTING_HEIGHT, SKIRTING_DEPTH),
      trimMaterial,
    );
    put(skirting, 0, floorY + SKIRTING_HEIGHT / 2, WALL_THICKNESS / 2 + SKIRTING_DEPTH / 2, group);
    addPanelling(group, trimLength, floorY, side === room.door?.wall ? room.door.offset : null);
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
  addWallDecor(wall, room, WALL_THICKNESS / 2, floorY);
  for (const { group } of list) fuse(group);
  return list;
}

/** Painted wooden panelling along the foot of a wall, with a gap for the door. */
function addPanelling(
  wall: THREE.Group,
  length: number,
  floorY: number,
  door: number | null,
): void {
  const z = WALL_THICKNESS / 2;
  const pieces: THREE.BufferGeometry[] = [];
  /** The boards behind the frames, and the line of shade round each frame: a paint a little darker each. */
  const recessed: THREE.BufferGeometry[] = [];
  const shade: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, out: number, into = pieces) =>
    into.push(new THREE.BoxGeometry(w, h, d).translate(x, floorY + y, z + out));
  const stretches: [number, number][] =
    door === null
      ? [[-length / 2, length / 2]]
      : [
          [-length / 2, door - DOOR_WIDTH / 2],
          [door + DOOR_WIDTH / 2, length / 2],
        ];
  for (const [from, to] of stretches) {
    const wide = to - from;
    const middle = (from + to) / 2;
    box(wide, PANEL_HEIGHT, 0.24, middle, PANEL_HEIGHT / 2, 0.12, recessed);
    box(wide, 0.5, 0.75, middle, PANEL_HEIGHT, 0.37);
    box(wide, 0.28, 0.5, middle, PANEL_HEIGHT - 0.5, 0.25);
    const count = Math.max(1, Math.round(wide / PANEL_WIDTH));
    for (let k = 0; k < count; k++) {
      const x = from + ((k + 0.5) * wide) / count;
      const [pw, ph] = [wide / count - 2, PANEL_HEIGHT - 4.6];
      const y = SKIRTING_HEIGHT + 0.9 + ph / 2;
      // A raised frame round each panel, and the panel's own face inside it.
      for (const side of [-1, 1]) {
        box(0.12, ph + 0.7, 0.2, x + side * (pw / 2 + 0.3), y, 0.3, shade);
        box(pw + 0.7, 0.12, 0.2, x, y + side * (ph / 2 + 0.3), 0.3, shade);
        box(0.32, ph, 0.26, x + (side * pw) / 2, y, 0.36);
        box(pw, 0.32, 0.26, x, y + (side * ph) / 2, 0.36);
      }
      box(pw - 1.6, ph - 1.6, 0.16, x, y, 0.3);
    }
  }
  for (const [list, tone] of [
    [pieces, 0xe9e6de],
    [recessed, 0xdad5c9],
    [shade, 0xaaa294],
  ] as const) {
    const mesh = new THREE.Mesh(mergeBufferGeometries([...list]), matte(tone));
    mesh.receiveShadow = true;
    wall.add(mesh);
  }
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
  const view = gardenView();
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
  const curtain = cloth(window.curtains);
  const shade = cloth(new THREE.Color(window.curtains).multiplyScalar(0.85));
  const curtainHeight = height + 12;
  for (const side of [-1, 1]) {
    for (let k = 0; k < CURTAIN_FOLDS; k++) {
      const fold = part(
        new THREE.CylinderGeometry(0.9, 1.15 + (k % 2) * 0.15, curtainHeight, 10),
        k % 2 ? shade : curtain,
      );
      put(
        fold,
        side * (width / 2 + 3.5 + k * 1.1),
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
    c.fillText(poster.text, w / 2, 56, w - 24);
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
