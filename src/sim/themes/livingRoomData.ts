// The Living Room's scenery fields in the track file: the room and its
// walls, the rug the track sits on, and the furniture and toys around it.
// Rectangles and points are in map units; heights are in units.

import type { MapPoint } from '../path';
import type { Json, JsonReader, Rect } from './jsonReader';

export type WallSide = 'north' | 'south' | 'east' | 'west';
const WALL_SIDES: readonly WallSide[] = ['north', 'south', 'east', 'west'];

export interface LivingRoomScenery {
  room: {
    wallHeight: number;
    wallColor: string;
    skirting: string;
    floorTones: string[];
    floorLevel: number;
  };
  rug: { rect: Rect; color: string; border: string; pattern: string; fringe: boolean };
  roomWindow: {
    wall: WallSide;
    width: number;
    height: number;
    sill: number;
    curtains: string;
  } | null;
  poster: { wall: WallSide; offset: number; height: number; text: string } | null;
  door: { wall: WallSide; offset: number } | null;
  sofa: {
    rect: Rect;
    fabric: string;
    cushions: string;
    pillows: string[];
    cat: { fur: string; stripes: string } | null;
  } | null;
  coffeeTable: {
    rect: Rect;
    height: number;
    wood: string;
    mug: MapPoint | null;
    magazine: MapPoint | null;
    remote: MapPoint | null;
  } | null;
  armchair: { rect: Rect; fabric: string } | null;
  tv: { cabinet: Rect; cabinetColor: string; screenWidth: number } | null;
  floorLamp: { at: MapPoint; glow: string } | null;
  plant: { at: MapPoint } | null;
  toyBox: { rect: Rect; color: string; trim: string } | null;
  teddyBear: { at: MapPoint; fur: string; bow: string } | null;
  bricks: { at: MapPoint; color: string; turn: number }[];
  bookColors: string[];
}

export function parseLivingRoomScenery(s: Json, r: JsonReader): LivingRoomScenery {
  const optional = (value: unknown, field: string) =>
    value === undefined ? null : r.object(value, field);
  const wall = (value: unknown, field: string): WallSide => {
    const side = WALL_SIDES.find((w) => w === value);
    if (!side) r.fail(field, `must be one of ${WALL_SIDES.join(', ')}`);
    return side as WallSide;
  };
  const optionalPoint = (value: unknown, field: string) =>
    value === undefined ? null : r.point(value, field);
  const room = r.object(s.room, 'scenery.room');
  const rug = r.object(s.rug, 'scenery.rug');
  const win = optional(s.roomWindow, 'scenery.roomWindow');
  const poster = optional(s.poster, 'scenery.poster');
  const door = optional(s.door, 'scenery.door');
  const sofa = optional(s.sofa, 'scenery.sofa');
  const cat = sofa ? optional(sofa.cat, 'scenery.sofa.cat') : null;
  const table = optional(s.coffeeTable, 'scenery.coffeeTable');
  const chair = optional(s.armchair, 'scenery.armchair');
  const tv = optional(s.tv, 'scenery.tv');
  const lamp = optional(s.floorLamp, 'scenery.floorLamp');
  const plant = optional(s.plant, 'scenery.plant');
  const toyBox = optional(s.toyBox, 'scenery.toyBox');
  const bear = optional(s.teddyBear, 'scenery.teddyBear');
  return {
    room: {
      wallHeight: r.number(room.wallHeight, 'scenery.room.wallHeight', 1),
      wallColor: r.string(room.wallColor, 'scenery.room.wallColor'),
      skirting: r.string(room.skirting, 'scenery.room.skirting'),
      floorTones: r.colors(room.floorTones, 'scenery.room.floorTones'),
      floorLevel: r.number(room.floorLevel, 'scenery.room.floorLevel'),
    },
    rug: {
      rect: r.rect(rug.rect, 'scenery.rug.rect'),
      color: r.string(rug.color, 'scenery.rug.color'),
      border: r.string(rug.border, 'scenery.rug.border'),
      pattern: r.string(rug.pattern, 'scenery.rug.pattern'),
      fringe: rug.fringe === true,
    },
    roomWindow: win && {
      wall: wall(win.wall, 'scenery.roomWindow.wall'),
      width: r.number(win.width, 'scenery.roomWindow.width', 1),
      height: r.number(win.height, 'scenery.roomWindow.height', 1),
      sill: r.number(win.sill, 'scenery.roomWindow.sill', 0),
      curtains: r.string(win.curtains, 'scenery.roomWindow.curtains'),
    },
    poster: poster && {
      wall: wall(poster.wall, 'scenery.poster.wall'),
      offset: r.number(poster.offset, 'scenery.poster.offset'),
      height: r.number(poster.height, 'scenery.poster.height', 0),
      text: r.string(poster.text, 'scenery.poster.text'),
    },
    door: door && {
      wall: wall(door.wall, 'scenery.door.wall'),
      offset: r.number(door.offset, 'scenery.door.offset'),
    },
    sofa: sofa && {
      rect: r.rect(sofa.rect, 'scenery.sofa.rect'),
      fabric: r.string(sofa.fabric, 'scenery.sofa.fabric'),
      cushions: r.string(sofa.cushions, 'scenery.sofa.cushions'),
      pillows: r.colors(sofa.pillows, 'scenery.sofa.pillows', 2),
      cat: cat && {
        fur: r.string(cat.fur, 'scenery.sofa.cat.fur'),
        stripes: r.string(cat.stripes, 'scenery.sofa.cat.stripes'),
      },
    },
    coffeeTable: table && {
      rect: r.rect(table.rect, 'scenery.coffeeTable.rect'),
      height: r.number(table.height, 'scenery.coffeeTable.height', 1),
      wood: r.string(table.wood, 'scenery.coffeeTable.wood'),
      mug: optionalPoint(table.mug, 'scenery.coffeeTable.mug'),
      magazine: optionalPoint(table.magazine, 'scenery.coffeeTable.magazine'),
      remote: optionalPoint(table.remote, 'scenery.coffeeTable.remote'),
    },
    armchair: chair && {
      rect: r.rect(chair.rect, 'scenery.armchair.rect'),
      fabric: r.string(chair.fabric, 'scenery.armchair.fabric'),
    },
    tv: tv && {
      cabinet: r.rect(tv.cabinet, 'scenery.tv.cabinet'),
      cabinetColor: r.string(tv.cabinetColor, 'scenery.tv.cabinetColor'),
      screenWidth: r.number(tv.screenWidth, 'scenery.tv.screenWidth', 1),
    },
    floorLamp: lamp && {
      at: r.point(lamp.at, 'scenery.floorLamp.at'),
      glow: r.string(lamp.glow, 'scenery.floorLamp.glow'),
    },
    plant: plant && { at: r.point(plant.at, 'scenery.plant.at') },
    toyBox: toyBox && {
      rect: r.rect(toyBox.rect, 'scenery.toyBox.rect'),
      color: r.string(toyBox.color, 'scenery.toyBox.color'),
      trim: r.string(toyBox.trim, 'scenery.toyBox.trim'),
    },
    teddyBear: bear && {
      at: r.point(bear.at, 'scenery.teddyBear.at'),
      fur: r.string(bear.fur, 'scenery.teddyBear.fur'),
      bow: r.string(bear.bow, 'scenery.teddyBear.bow'),
    },
    bricks: r.list(s.bricks, 'scenery.bricks').map((brick, i) => ({
      at: r.point(brick.at, `scenery.bricks[${i}].at`),
      color: r.string(brick.color, `scenery.bricks[${i}].color`),
      turn: r.numberOr(brick.turn, `scenery.bricks[${i}].turn`, 0),
    })),
    bookColors: r.colors(s.bookColors, 'scenery.bookColors'),
  };
}
