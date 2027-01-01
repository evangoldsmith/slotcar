// The Living Room's wooden furniture: the oak coffee table (with a mug of
// coffee, a racing magazine and the TV remote) and the TV cabinet with a
// flat screen showing the game's title.

import * as THREE from 'three';
import { wood } from '../textures/interior';
import type { MapPoint } from '../../sim/path';
import type { LivingRoomScenery } from '../../sim/themes/livingRoomData';
import type { TrackData } from '../../sim/trackData';
import { worldPoint, worldRect } from './roomPlan';
import { fuse, canvasTexture, matte, part, put, shiny, softBox } from '../softShapes';

const TABLE_TOP_THICKNESS = 1.2;
const SHELF_HEIGHT = 2.2;
const CABINET_HEIGHT = 6.4;
const CABINET_LEG_HEIGHT = 1.2;
const CABINET_DOORS = 3;
/** The screen's height for its width (16:9). */
const SCREEN_ASPECT = 9 / 16;

type Table = NonNullable<LivingRoomScenery['coffeeTable']>;
type Tv = NonNullable<LivingRoomScenery['tv']>;

export function addCoffeeTable(scene: THREE.Scene, data: TrackData, table: Table): void {
  const area = worldRect(data, table.rect);
  const { width, depth } = area;
  const height = table.height;
  const group = new THREE.Group();
  const oak = wood(table.wood);
  const darkOak = wood(new THREE.Color(table.wood).multiplyScalar(0.88));
  put(
    softBox(width, TABLE_TOP_THICKNESS, depth, 0.45, oak),
    0,
    height - TABLE_TOP_THICKNESS / 2,
    0,
    group,
  );
  // An apron under the top edge and a lower shelf.
  put(
    softBox(width - 2, 1.0, depth - 2, 0.2, darkOak),
    0,
    height - TABLE_TOP_THICKNESS - 0.5,
    0,
    group,
  );
  put(softBox(width - 4.4, 0.6, depth - 4.4, 0.25, darkOak), 0, SHELF_HEIGHT, 0, group);
  const legHeight = height - TABLE_TOP_THICKNESS;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = part(new THREE.CylinderGeometry(0.62, 0.42, legHeight, 10), darkOak);
      put(leg, sx * (width / 2 - 1.8), legHeight / 2, sz * (depth / 2 - 1.8), group);
    }
  }
  const local = (point: MapPoint) => {
    const at = worldPoint(data, point);
    return { x: at.x - area.x, z: at.z - area.z };
  };
  if (table.mug) {
    const at = local(table.mug);
    const mug = coffeeMug();
    mug.position.set(at.x, height, at.z);
    mug.rotation.y = 0.6;
    group.add(mug);
  }
  if (table.magazine) {
    const at = local(table.magazine);
    const magazine = racingMagazine();
    magazine.rotation.y = 0.14 + Math.PI / 2;
    put(magazine, at.x, height + 0.09, at.z, group);
  }
  if (table.remote) {
    const at = local(table.remote);
    const remote = tvRemote();
    remote.position.set(at.x, height, at.z);
    remote.rotation.y = -0.25;
    group.add(remote);
  }
  group.position.set(area.x, 0, area.z);
  scene.add(fuse(group));
}

function coffeeMug(): THREE.Group {
  const mug = new THREE.Group();
  const china = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    shininess: 80,
    side: THREE.DoubleSide,
  });
  put(part(new THREE.CylinderGeometry(1.05, 0.95, 2.0, 20, 1, true), china), 0, 1.0, 0, mug);
  put(part(new THREE.CircleGeometry(0.95, 20), china), 0, 0.02, 0, mug).rotation.x = -Math.PI / 2;
  put(part(new THREE.CircleGeometry(0.98, 20), shiny(0x5a3418, 90)), 0, 1.65, 0, mug).rotation.x =
    -Math.PI / 2;
  const handle = part(new THREE.TorusGeometry(0.55, 0.16, 8, 14, Math.PI), china);
  handle.rotation.z = -Math.PI / 2;
  put(handle, 1.0, 1.0, 0, mug);
  return mug;
}

function racingMagazine(): THREE.Mesh {
  const cover = canvasTexture(160, 220, (c, w) => {
    c.fillStyle = '#f6c9b8';
    c.fillRect(0, 0, w, 220);
    c.fillStyle = '#ff5a4e';
    c.fillRect(0, 0, w, 44);
    c.fillStyle = '#ffffff';
    c.font = 'bold 30px sans-serif';
    c.fillText('SLOT', 12, 34);
    c.fillStyle = '#3a7bff';
    c.fillRect(20, 62, 120, 96);
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.moveTo(34, 140);
    c.lineTo(60, 116);
    c.lineTo(110, 114);
    c.lineTo(128, 140);
    c.closePath();
    c.fill();
    c.fillStyle = '#1d2433';
    c.fillRect(20, 176, 100, 8);
    c.fillRect(20, 194, 70, 8);
  });
  const paper = matte(0xf5efdf);
  const magazine = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.18, 8.4), [
    paper,
    paper,
    new THREE.MeshLambertMaterial({ map: cover }),
    paper,
    paper,
    paper,
  ]);
  magazine.castShadow = true;
  magazine.receiveShadow = true;
  return magazine;
}

function tvRemote(): THREE.Group {
  const remote = new THREE.Group();
  put(softBox(1.15, 0.4, 3.8, 0.18, shiny(0x23262d, 70)), 0, 0.2, 0, remote);
  const buttons: [number, number, number][] = [
    [0, -1.1, 0xff5a4e],
    [-0.25, -0.3, 0xcfd3da],
    [0.25, -0.3, 0xcfd3da],
    [-0.25, 0.3, 0xcfd3da],
    [0.25, 0.3, 0xcfd3da],
    [0, 1.0, 0x3a7bff],
  ];
  for (const [x, z, color] of buttons) {
    put(
      new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 8), matte(color)),
      x,
      0.44,
      z,
      remote,
    );
  }
  return remote;
}

export function addTvCabinet(scene: THREE.Scene, data: TrackData, tv: Tv, floorY: number): void {
  const area = worldRect(data, tv.cabinet);
  const { width, depth } = area;
  const group = new THREE.Group();
  const body = wood(tv.cabinetColor);
  const doorMaterial = wood(new THREE.Color(tv.cabinetColor).multiplyScalar(1.22));
  const brass = shiny(0xd9b45a, 90);
  const black = shiny(0x23262d, 70);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = part(new THREE.CylinderGeometry(0.3, 0.22, CABINET_LEG_HEIGHT, 6), black);
      put(leg, sx * (width / 2 - 1), CABINET_LEG_HEIGHT / 2, sz * (depth / 2 - 0.8), group);
    }
  }
  const middle = CABINET_LEG_HEIGHT + CABINET_HEIGHT / 2;
  put(softBox(width, CABINET_HEIGHT, depth, 0.35, body), 0, middle, 0, group);
  // Doors face the room (north, toward -z), each with a brass knob.
  const doorWidth = width / CABINET_DOORS;
  for (let k = 0; k < CABINET_DOORS; k++) {
    const x = -width / 2 + doorWidth * (k + 0.5);
    put(
      part(new THREE.BoxGeometry(doorWidth - 1.0, CABINET_HEIGHT - 1.4, 0.2), doorMaterial),
      x,
      middle,
      -depth / 2 - 0.05,
      group,
    );
    const knobX = k === 1 ? 0 : (k === 0 ? 1 : -1) * (doorWidth / 2 - 1.6);
    put(
      part(new THREE.SphereGeometry(0.28, 10, 8), brass),
      x + knobX,
      middle,
      -depth / 2 - 0.25,
      group,
    );
  }
  const top = CABINET_LEG_HEIGHT + CABINET_HEIGHT;
  // The TV on its stand.
  const screenWidth = tv.screenWidth;
  const screenHeight = screenWidth * SCREEN_ASPECT + 0.7;
  put(softBox(9, 0.4, 3.4, 0.15, black), 0, top + 0.2, 0, group);
  put(part(new THREE.BoxGeometry(1.4, 2.2, 0.8), black), 0, top + 1.3, 0.4, group);
  const screenY = top + 2.4 + screenHeight / 2;
  put(softBox(screenWidth, screenHeight, 0.9, 0.3, shiny(0x15171c, 90)), 0, screenY, 0, group);
  const picture = new THREE.Mesh(
    new THREE.PlaneGeometry(screenWidth - 1.4, screenHeight - 1.4),
    new THREE.MeshBasicMaterial({ map: titleScreen() }),
  );
  picture.rotation.y = Math.PI;
  put(picture, 0, screenY, -0.46, group);
  // A small sound bar in front of the stand.
  put(softBox(12, 1.1, 1.4, 0.4, black), 0, top + 0.55, -1.4, group);
  group.position.set(area.x, floorY, area.z);
  scene.add(fuse(group));
}

/** The game's title screen, as shown on the TV. */
function titleScreen(): THREE.CanvasTexture {
  return canvasTexture(512, 288, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#fff3a8');
    sky.addColorStop(1, '#ffab5e');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#4b5160';
    c.fillRect(0, 200, w, 48);
    c.fillStyle = '#15171c';
    c.fillRect(0, 214, w, 5);
    c.fillRect(0, 230, w, 5);
    c.font = 'italic 900 78px sans-serif';
    c.textAlign = 'center';
    for (const [word, y, color] of [
      ['RAIL', 88, '#ffffff'],
      ['RACERS', 164, '#e63946'],
    ] as const) {
      c.fillStyle = '#1d2433';
      c.fillText(word, w / 2 + 4, y + 6);
      c.fillStyle = color;
      c.fillText(word, w / 2, y);
    }
  });
}
