// The Living Room: an indoor track laid on a rug, lit warmly through the
// window and by a floor lamp. Builds the room (floor, rug and walls that
// hide when the camera is outside them) and its furniture and toys.
// Returns the hook that hides the walls for each camera before it renders.

import * as THREE from 'three';
import type { TrackData } from '../../sim/trackData';
import { addArmchair, addFloorLamp, addPottedPlant } from '../livingRoom/cornerPieces';
import { addRoomShell } from '../livingRoom/roomShell';
import { addSofa } from '../livingRoom/sofa';
import { addCoffeeTable, addTvCabinet } from '../livingRoom/tables';
import { addBricks, addTeddyBear, addToyBox } from '../livingRoom/toys';
import { addSunlight } from './lighting';

const BACKGROUND_COLOR = 0xefe6da;
/** Fog starts and is complete at these distances, units: only far table views fade. */
const FOG_NEAR = 220;
const FOG_FAR = 700;
/** The sun's shadow covers the whole room, units either side of the middle. */
const SHADOW_EXTENT = 75;
/** Far plane: enough for the table view from outside the room, units. */
export const LIVING_ROOM_CAMERA_FAR = 900;

export function addLivingRoom(scene: THREE.Scene, data: TrackData): void {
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
}
