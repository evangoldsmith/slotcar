// The Proving Ground's surroundings: an indoor workbench. The track is laid
// on a planked wooden table in a dim room, lit by a desk lamp, with tools,
// a mug and a slot-car box scattered around it. It should read as the place
// you try cars out, not a race venue.

import * as THREE from 'three';
import type { Track } from '../../sim/track';
import type { Vec2 } from '../../sim/vec';
import { flatMaterial } from '../materials';
import { addSunlight } from './lighting';

const ROOM_COLOR = 0x3b3440;
/** Fog fades the far end of the table into the room, units from the camera. */
const FOG_NEAR = 110;
const FOG_FAR = 260;

/** Margin of table around the track's bounds, units. */
const TABLE_MARGIN = 30;
const TABLE_THICKNESS = 2.5;
const PLANK_WIDTH = 9;
const PLANK_COLORS = [0xc58f5e, 0xb98152, 0xcf9a68, 0xbd8756];
const PLANK_GAP_COLOR = 0x8a5a36;
const TABLE_LEG_HEIGHT = 40;
const FLOOR_COLOR = 0x2b2630;
/** Objects keep at least this far from the track centerline, units. */
const PROP_CLEARANCE = 7.5;

interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function boundsOf(points: readonly Vec2[]): Bounds {
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

function addTable(scene: THREE.Scene, bounds: Bounds): Bounds {
  const table: Bounds = {
    minX: bounds.minX - TABLE_MARGIN,
    maxX: bounds.maxX + TABLE_MARGIN,
    minZ: bounds.minZ - TABLE_MARGIN,
    maxZ: bounds.maxZ + TABLE_MARGIN,
  };
  const depth = table.maxZ - table.minZ;
  const centerZ = (table.minZ + table.maxZ) / 2;
  // Planks run along z; a slightly darker gap shows between them.
  const gap = new THREE.Mesh(
    new THREE.BoxGeometry(table.maxX - table.minX, TABLE_THICKNESS, depth),
    flatMaterial(PLANK_GAP_COLOR),
  );
  gap.position.set((table.minX + table.maxX) / 2, -TABLE_THICKNESS / 2 - 0.02, centerZ);
  gap.receiveShadow = true;
  scene.add(gap);
  const plankMaterials = PLANK_COLORS.map((c) => flatMaterial(c));
  let i = 0;
  for (let x = table.minX; x < table.maxX - 0.01; x += PLANK_WIDTH, i++) {
    const width = Math.min(PLANK_WIDTH, table.maxX - x) - 0.15;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(width, TABLE_THICKNESS, depth),
      plankMaterials[i % plankMaterials.length],
    );
    plank.position.set(x + width / 2 + 0.075, -TABLE_THICKNESS / 2, centerZ);
    plank.receiveShadow = true;
    scene.add(plank);
  }
  const legMaterial = flatMaterial(PLANK_GAP_COLOR);
  for (const x of [table.minX + 4, table.maxX - 4]) {
    for (const z of [table.minZ + 4, table.maxZ - 4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4, TABLE_LEG_HEIGHT, 4), legMaterial);
      leg.position.set(x, -TABLE_THICKNESS - TABLE_LEG_HEIGHT / 2, z);
      scene.add(leg);
    }
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), flatMaterial(FLOOR_COLOR));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -TABLE_THICKNESS - TABLE_LEG_HEIGHT;
  scene.add(floor);
  return table;
}

/** An articulated desk lamp standing at (x, z), its shade aimed at the track. */
function addDeskLamp(scene: THREE.Scene, x: number, z: number, aimAt: THREE.Vector3): void {
  const lamp = new THREE.Group();
  const metal = new THREE.MeshPhongMaterial({ color: 0x2f6f73, shininess: 70, flatShading: true });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.8, 16), metal);
  base.position.y = 0.4;
  lamp.add(base);
  const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 16, 0.6), metal);
  lowerArm.position.set(0, 8, 0);
  lowerArm.rotation.z = 0.25;
  lamp.add(lowerArm);
  const elbow = new THREE.Vector3(-Math.sin(0.25) * 16, 16, 0);
  const upperArm = new THREE.Mesh(new THREE.BoxGeometry(12, 0.6, 0.6), metal);
  upperArm.position.set(elbow.x + 5.6, elbow.y + 1.5, 0);
  upperArm.rotation.z = 0.25;
  lamp.add(upperArm);
  const head = new THREE.Group();
  head.position.set(elbow.x + 11.5, elbow.y + 3, 0);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(3, 4, 16, 1, true), metal);
  (shade.material as THREE.MeshPhongMaterial).side = THREE.DoubleSide;
  head.add(shade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff1c9 }),
  );
  bulb.position.y = -1.4;
  head.add(bulb);
  lamp.add(head);
  lamp.traverse((o) => {
    o.castShadow = true;
  });
  lamp.position.set(x, 0, z);
  // Turn the lamp so its arm reaches toward the track, then tip the shade down.
  lamp.rotation.y = Math.atan2(-(aimAt.z - z), aimAt.x - x);
  head.rotation.z = -0.5;
  scene.add(lamp);
}

/** Small table clutter, each built around its own origin lying on the table. */
const PROPS: Record<string, () => THREE.Object3D> = {
  wrench() {
    const g = new THREE.Group();
    const steel = new THREE.MeshPhongMaterial({
      color: 0xb8bec6,
      shininess: 90,
      flatShading: true,
    });
    const handle = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 1.2), steel);
    g.add(handle);
    for (const end of [-1, 1]) {
      const jaw = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.5, 6, 12, Math.PI * 1.4), steel);
      jaw.rotation.x = -Math.PI / 2;
      jaw.position.x = end * 5.6;
      jaw.rotation.z = end > 0 ? -Math.PI * 0.2 : Math.PI * 0.8;
      g.add(jaw);
    }
    g.position.y = 0.3;
    return g;
  },
  screwdriver() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 5, 6).rotateZ(Math.PI / 2),
      flatMaterial(0xe8453c),
    );
    handle.position.x = -3;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 7, 6).rotateZ(Math.PI / 2),
      new THREE.MeshPhongMaterial({ color: 0xcfd4da, shininess: 100 }),
    );
    shaft.position.x = 3;
    g.add(handle, shaft);
    g.position.y = 0.9;
    return g;
  },
  pencil() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 9, 6).rotateZ(Math.PI / 2),
      flatMaterial(0xffc93c),
    );
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 1.4, 6).rotateZ(-Math.PI / 2),
      flatMaterial(0xe9c9a0),
    );
    tip.position.x = 5.2;
    g.add(body, tip);
    g.position.y = 0.45;
    return g;
  },
  ruler() {
    const ruler = new THREE.Mesh(new THREE.BoxGeometry(30, 0.2, 2.6), flatMaterial(0xf2d35b));
    ruler.position.y = 0.1;
    return ruler;
  },
  mug() {
    const g = new THREE.Group();
    const ceramic = flatMaterial(0xe9eef2);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.2, 5, 14), ceramic);
    cup.position.y = 2.5;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.4, 6, 10, Math.PI), ceramic);
    handle.position.set(2.4, 2.6, 0);
    handle.rotation.z = -Math.PI / 2;
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(2.1, 14), flatMaterial(0x4a2c1d));
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 4.6;
    g.add(cup, handle, coffee);
    return g;
  },
  carBox() {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(14, 3, 8), flatMaterial(0xffffff));
    box.position.y = 1.5;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.4, 8.2), flatMaterial(0xff5a4e));
    lid.position.y = 3.1;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.45, 1.4), flatMaterial(0x1d2433));
    stripe.position.y = 3.1;
    g.add(box, lid, stripe);
    return g;
  },
  nuts() {
    const g = new THREE.Group();
    const steel = new THREE.MeshPhongMaterial({
      color: 0x9aa3ad,
      shininess: 90,
      flatShading: true,
    });
    const spots = [
      [0, 0],
      [2.2, 0.8],
      [0.8, 2.4],
      [-1.8, 1.4],
    ];
    for (const [x, z] of spots) {
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.6, 6), steel);
      nut.position.set(x, 0.3, z);
      g.add(nut);
    }
    return g;
  },
};

/** Where each prop goes, as a fraction across the table margin (-1 = outer edge side). */
interface Placement {
  prop: keyof typeof PROPS;
  x: number;
  z: number;
  turn: number;
}

function clearOfTrack(centerline: readonly Vec2[], x: number, z: number, radius: number): boolean {
  for (let i = 0; i < centerline.length; i += 6) {
    const p = centerline[i];
    if (Math.hypot(p.x - x, p.z - z) < PROP_CLEARANCE + radius) return false;
  }
  return true;
}

function addProps(scene: THREE.Scene, track: Track, bounds: Bounds): void {
  const midX = (bounds.minX + bounds.maxX) / 2;
  const midZ = (bounds.minZ + bounds.maxZ) / 2;
  const placements: Placement[] = [
    { prop: 'ruler', x: midX - 4, z: bounds.maxZ + 13, turn: 0.04 },
    { prop: 'pencil', x: midX + 14, z: bounds.maxZ + 8, turn: -0.5 },
    { prop: 'wrench', x: bounds.minX - 10, z: midZ + 8, turn: 1.2 },
    { prop: 'screwdriver', x: midX + 6, z: bounds.minZ - 10, turn: 0.3 },
    { prop: 'mug', x: bounds.maxX + 10, z: bounds.minZ - 4, turn: 0.8 },
    { prop: 'carBox', x: bounds.maxX + 13, z: bounds.maxZ + 4, turn: -0.35 },
    { prop: 'nuts', x: midX + 3, z: midZ - 1, turn: 0 },
    { prop: 'nuts', x: bounds.minX - 6, z: bounds.minZ - 6, turn: 1 },
  ];
  for (const { prop, x, z, turn } of placements) {
    const object = PROPS[prop]();
    const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
    if (!clearOfTrack(track.centerline, x, z, Math.max(size.x, size.z) / 2)) continue;
    object.position.x += x;
    object.position.z += z;
    object.rotation.y = turn;
    object.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
    });
    scene.add(object);
  }
}

export function addWorkbench(scene: THREE.Scene, track: Track): void {
  const bounds = boundsOf(track.centerline);
  const center = new THREE.Vector3(
    (bounds.minX + bounds.maxX) / 2,
    0,
    (bounds.minZ + bounds.maxZ) / 2,
  );
  scene.background = new THREE.Color(ROOM_COLOR);
  scene.fog = new THREE.Fog(ROOM_COLOR, FOG_NEAR, FOG_FAR);
  const lampX = bounds.minX - 14;
  const lampZ = bounds.minZ - 14;
  addSunlight(scene, {
    skyColor: 0xfff1e0,
    groundColor: 0x5a4636,
    ambientIntensity: 0.7,
    sunColor: 0xffe2b8,
    sunIntensity: 0.95,
    // Light comes from the lamp's side of the table.
    sunPosition: new THREE.Vector3(lampX + 20, 90, lampZ + 10),
    sunTarget: center,
  });
  addTable(scene, bounds);
  addDeskLamp(scene, lampX, lampZ, center);
  addProps(scene, track, bounds);
}
