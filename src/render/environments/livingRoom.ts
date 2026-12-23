// The Living Room: an indoor track laid on a rug, lit warmly through the
// window and by a floor lamp. Builds the room (floor, rug and walls that
// hide when the camera is outside them) and its furniture and toys.
// Returns the step that moves the peg-doll crowd.

import * as THREE from 'three';
import { createRng } from '../../sim/rng';
import { buildScenery } from '../../sim/scenery';
import { createSite, type Circle } from '../../sim/site';
import { rectFootprint } from '../../sim/town';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import type { TracksideOptions } from '../../sim/trackside';
import { addArmchair, addFloorLamp, addPottedPlant } from '../livingRoom/cornerPieces';
import { createPlaythings } from '../livingRoom/playthings';
import { roomHalfSize } from '../livingRoom/roomPlan';
import { addRoomShell } from '../livingRoom/roomShell';
import { addSofa } from '../livingRoom/sofa';
import { addCoffeeTable, addTvCabinet } from '../livingRoom/tables';
import { addBricks, addTeddyBear, addToyBox } from '../livingRoom/toys';
import { createFans } from '../scenery/fans';
import { addTrackLife } from '../scenery/trackLife';
import { addSunlight } from './lighting';

const BACKGROUND_COLOR = 0xefe6da;
/** Fog starts and is complete at these distances, units: only far table views fade. */
const FOG_NEAR = 220;
const FOG_FAR = 700;
/** The sun's shadow covers the whole room, units either side of the middle. */
const SHADOW_EXTENT = 75;
/** Far plane: enough for the table view from outside the room, units. */
export const LIVING_ROOM_CAMERA_FAR = 900;

const TRACKSIDE: TracksideOptions = {
  seed: 97,
  line: 4.7,
  rows: 3,
  crowdShare: 0.6,
  fences: true,
  tires: true,
  marshals: false,
  lights: false,
  stalls: [],
};
const FAN_SEED = 101;
/** Room the plant, the lamp, the bear and a brick take, units. */
const PLANT_ROOM = 6;
const LAMP_ROOM = 3;
const BEAR_ROOM = 4.6;
const BRICK_ROOM = 2;
/** The crowd stays this far inside the walls, units. */
const WALL_GAP = 2;

export function addLivingRoom(
  scene: THREE.Scene,
  track: Track,
  data: TrackData,
): (time: number) => void {
  const room = data.scenery.room;
  if (!room) throw new Error(`${data.id} has no room scenery`);
  const floorY = room.room.floorLevel;
  scene.background = new THREE.Color(BACKGROUND_COLOR);
  scene.fog = new THREE.Fog(BACKGROUND_COLOR, FOG_NEAR, FOG_FAR);
  addSunlight(scene, {
    skyColor: 0xfff6ea,
    groundColor: 0x9a7a5a,
    ambientIntensity: 0.8,
    sunColor: 0xfff0d8,
    sunIntensity: 0.8,
    // Light falls in through the north window, from high and a little west.
    sunPosition: new THREE.Vector3(-40, 140, -70),
    shadowExtent: SHADOW_EXTENT,
    shadowFar: 320,
  });
  const shell = addRoomShell(scene, data, room);
  scene.onBeforeRender = (_renderer, _scene, camera) => shell.hideWallsFrom(camera);
  if (room.sofa) addSofa(scene, data, room.sofa, floorY);
  if (room.coffeeTable) addCoffeeTable(scene, data, room.coffeeTable);
  if (room.armchair) addArmchair(scene, data, room.armchair);
  if (room.tv) addTvCabinet(scene, data, room.tv, floorY);
  if (room.floorLamp) addFloorLamp(scene, data, room.floorLamp, floorY);
  if (room.plant) addPottedPlant(scene, data, room.plant.at, floorY);
  if (room.toyBox) addToyBox(scene, data, room.toyBox);
  if (room.teddyBear) addTeddyBear(scene, data, room.teddyBear);
  addBricks(scene, data, room.bricks);

  // The peg dolls who came to watch, on the rug and on bleachers made of books, and the rest of the toys.
  const circles: Circle[] = room.bricks.map((b) => ({
    at: mapToWorld(data, b.at),
    radius: BRICK_ROOM,
  }));
  if (room.plant) circles.push({ at: mapToWorld(data, room.plant.at), radius: PLANT_ROOM });
  if (room.floorLamp) circles.push({ at: mapToWorld(data, room.floorLamp.at), radius: LAMP_ROOM });
  if (room.teddyBear) circles.push({ at: mapToWorld(data, room.teddyBear.at), radius: BEAR_ROOM });
  const furniture = [
    room.sofa?.rect,
    room.coffeeTable?.rect,
    room.armchair?.rect,
    room.tv?.cabinet,
    room.toyBox?.rect,
  ].flatMap((rect) => (rect ? [rectFootprint(data, rect)] : []));
  const inside = roomHalfSize(data) - WALL_GAP;
  const site = createSite(track, buildScenery(data, track), {
    circles,
    footprints: furniture,
    closed: (x, z) => Math.abs(x) > inside || Math.abs(z) > inside,
  });
  const rug = rectFootprint(data, room.rug.rect);
  const floor = (x: number, z: number) =>
    Math.abs(x - rug.at.x) < rug.maxX && Math.abs(z - rug.at.z) < rug.maxZ ? 0 : floorY;
  const playthings = createPlaythings(track, site, room.bookColors);
  const dolls = [
    ...playthings.bleachers(),
    ...addTrackLife(scene, track, site, TRACKSIDE).map((spot) => ({
      ...spot,
      y: floor(spot.x, spot.z),
    })),
  ];
  playthings.addToys(scene, floor);
  const fans = createFans(dolls, createRng(FAN_SEED), 'pegs');
  scene.add(fans.object);
  return fans.update;
}
