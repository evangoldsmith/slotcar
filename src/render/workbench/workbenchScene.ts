// The garage's 3D view: the chosen car on a workbench, the other cars on a
// shelf behind it and the paint pots in front. In Paint the camera shows it
// all; in Parts it moves in on the car and the pots slide away. It also says
// where things are on screen, so the garage can put its labels on the car and
// its buttons over the pots and the shelf.

import * as THREE from 'three';
import type { Build, CarDefinition, CarPaint } from '../../sim/carStats';
import type { SlotId } from '../../sim/parts';
import { createCarModel } from '../carModels';
import { disposeObject } from '../dispose';
import { createPaintPots, type PotLayout } from './paintPots';
import { addRoom, MAT, SHELF } from './room';

export type WorkbenchView = 'paint' | 'parts';

/** A place on screen, CSS pixels from the canvas's top left. */
export interface ScreenPoint {
  x: number;
  y: number;
}

export interface Shown {
  car: CarDefinition;
  paint: CarPaint;
  build: Build;
}

export interface WorkbenchScene {
  /** The car on the mat. It hops when a different car takes its place. */
  showCar(shown: Shown): void;
  /** The cars on the shelf, left to right. Show as many as `shelfSize` says fit. */
  showShelf(cars: readonly Shown[]): void;
  /** The paint colors, and which one is open (-1 for none). */
  showPots(colors: readonly string[], open: number): void;
  /** `potsAway` also clears the pots in Paint, for choosing a number. */
  setView(view: WorkbenchView, potsAway?: boolean): void;
  /** Moves the car this far to the right in Parts, CSS pixels, to stand clear of a drawer. */
  shiftParts(pixels: number): void;
  /** Turns the car by hand, radians. */
  turnBy(radians: number): void;
  render(renderer: THREE.WebGLRenderer, dt: number): void;
  /** Where each part sits on the car right now. Read after `render`. */
  partSpots(): Record<SlotId, ScreenPoint>;
  /** Where the parts will sit in Parts once the camera and the car have come to rest. */
  restingPartSpots(): Record<SlotId, ScreenPoint>;
  /** Where the pots and the shelf cars are in Paint, once the camera has come to rest. */
  potSpots(): ScreenPoint[];
  shelfSpots(): ScreenPoint[];
  readonly shelfSize: number;
  dispose(): void;
}

interface Shot {
  from: THREE.Vector3;
  at: THREE.Vector3;
  fov: number;
}

interface Layout {
  /** The window shape the shots were framed for; narrower ones see more height. */
  aspect: number;
  shots: Record<WorkbenchView, Shot>;
  pots: PotLayout;
  shelf: { size: number; gap: number; scale: number };
}

const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const WIDE: Layout = {
  aspect: 1280 / 668,
  shots: {
    paint: { from: at(0, 3, 8.4), at: at(0, 1.42, 0), fov: 36 },
    parts: { from: at(0, 2.7, 6.9), at: at(0, 0.52, 0), fov: 36 },
  },
  pots: { columns: 12, gap: 0.6, rowGap: 0.9, scale: 0.92, z: 2.7 },
  shelf: { size: 5, gap: 1.85, scale: 0.56 },
};
const TALL: Layout = {
  aspect: 390 / 844,
  shots: {
    paint: { from: at(0, 4.4, 9.6), at: at(0, 0.75, 0), fov: 42 },
    parts: { from: at(0, 3.3, 8.6), at: at(0, 0.18, 0), fov: 42 },
  },
  pots: { columns: 6, gap: 0.46, rowGap: 0.9, scale: 0.72, z: 2.4 },
  shelf: { size: 3, gap: 1.5, scale: 0.47 },
};

/** Where parts sit on a car, as shares of its box: across, up, and back to front. */
const PART_SPOTS: Record<SlotId, [number, number, number]> = {
  engine: [0.5, 0.56, 0.82],
  gearbox: [0.97, 0.42, 0.5],
  tires: [0.98, 0.2, 0.8],
  suspension: [0.98, 0.2, 0.2],
  weight: [0.5, 0.93, 0.42],
  aero: [0.5, 0.72, 0.03],
};

/** The car's resting angle: a front three-quarter view. */
const REST_TURN = -0.95;
/** Shelf cars stand side on, turned a little to the camera. */
const SHELF_TURN = -Math.PI / 2 + 0.25;
/** How fast the camera and the car's turn settle, per second. */
const CAMERA_RATE = 5;
const TURN_RATE = 8;
/** The hop when a new car lands on the mat: its height, and hops per second. */
const HOP_HEIGHT = 0.28;
const HOP_RATE = 3.2;
const SETTLED = 0.002;

const UP = at(0, 1, 0);

function settle(value: number, goal: number, dt: number, rate: number): number {
  const next = value + (goal - value) * (1 - Math.exp(-dt * rate));
  return Math.abs(goal - next) < SETTLED ? goal : next;
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createWorkbenchScene(): WorkbenchScene {
  const scene = new THREE.Scene();
  addRoom(scene);
  const camera = new THREE.PerspectiveCamera(WIDE.shots.paint.fov, 1, 0.1, 60);
  const pots = createPaintPots();
  const shelf = new THREE.Group();
  const stand = new THREE.Group();
  stand.position.set(0, MAT.y, MAT.z);
  scene.add(pots.root, shelf, stand);

  let layout = WIDE;
  const size = new THREE.Vector2(1, 1);
  let view: WorkbenchView = 'paint';
  let potsAway = false;
  let partsShift = 0;
  /** 0 framed for Paint, 1 for Parts. */
  let closeness = 0;
  let turn = REST_TURN;
  let turnGoal = REST_TURN;
  let hop = 1;
  let carId: string | null = null;
  const carBox = new THREE.Box3();
  let shelfCars: readonly Shown[] = [];
  /** The cars standing on the shelf, by their id and look. */
  let shelfModels = new Map<string, THREE.Group>();
  let potColors: readonly string[] = [];
  let openPot = -1;

  /** A car standing on its middle, casting and catching shadows. */
  function standing({ car, paint, build }: Shown): THREE.Group {
    const model = createCarModel(car.model, paint, build);
    model.root.position.z = -model.centerZ;
    const holder = new THREE.Group();
    holder.add(model.root);
    holder.traverse((object) => {
      object.castShadow = object.receiveShadow = true;
    });
    return holder;
  }

  function empty(group: THREE.Group): void {
    disposeObject(group);
    group.clear();
  }

  /** Puts the shelf's cars in place, building only the ones that weren't there yet. */
  function fillShelf(): void {
    const standingThere = shelfModels;
    shelfModels = new Map();
    shelf.clear();
    const { gap, scale, size: fits } = layout.shelf;
    shelfCars.slice(0, fits).forEach((shown, i, all) => {
      const look = JSON.stringify([shown.car.id, shown.paint, shown.build]);
      const car = standingThere.get(look) ?? standing(shown);
      standingThere.delete(look);
      shelfModels.set(look, car);
      car.scale.setScalar(scale);
      car.position.set((i - (all.length - 1) / 2) * gap, SHELF.y, SHELF.z);
      car.rotation.y = SHELF_TURN;
      shelf.add(car);
    });
    for (const gone of standingThere.values()) disposeObject(gone);
  }

  const drawPots = () => pots.show(potColors, openPot, layout.pots);

  /** Picks the layout for the window's shape. */
  function fitWindow(): void {
    size.set(innerWidth, innerHeight);
    const next = innerWidth < innerHeight ? TALL : WIDE;
    if (next === layout) return;
    layout = next;
    fillShelf();
    drawPots();
  }

  function aimCamera(share: number): void {
    const { paint, parts } = layout.shots;
    const eased = share * share * (3 - 2 * share);
    camera.position.lerpVectors(paint.from, parts.from, eased);
    camera.lookAt(new THREE.Vector3().lerpVectors(paint.at, parts.at, eased));
    camera.aspect = size.x / size.y;
    // A narrower window than the shot was framed for sees more above and below instead of less at the sides.
    const half = Math.tan(
      THREE.MathUtils.degToRad((paint.fov + (parts.fov - paint.fov) * eased) / 2),
    );
    const wider = Math.max(1, layout.aspect / camera.aspect);
    camera.fov = THREE.MathUtils.radToDeg(Math.atan(half * wider)) * 2;
    camera.setViewOffset(size.x, size.y, -partsShift * eased, 0, size.x, size.y);
    camera.updateMatrixWorld();
  }

  function onScreen(point: THREE.Vector3): ScreenPoint {
    const { x, y } = point.project(camera);
    return { x: ((x + 1) / 2) * size.x, y: ((1 - y) / 2) * size.y };
  }

  /** Where the parts are with the car turned this far and standing this high, seen by the camera as it stands. */
  function spotsOnCar(turned: number, floor: number): Record<SlotId, ScreenPoint> {
    const boxSize = carBox.getSize(new THREE.Vector3());
    const spot = (slot: SlotId): ScreenPoint => {
      const [across, up, along] = PART_SPOTS[slot];
      const point = new THREE.Vector3(across, up, along).multiply(boxSize).add(carBox.min);
      return onScreen(point.applyAxisAngle(UP, turned).add(at(0, floor, MAT.z)));
    };
    return {
      engine: spot('engine'),
      gearbox: spot('gearbox'),
      tires: spot('tires'),
      suspension: spot('suspension'),
      weight: spot('weight'),
      aero: spot('aero'),
    };
  }

  /** Measures with the camera where it rests in Paint, also while it is still on its way. */
  function inPaintView<T>(measure: () => T): T {
    aimCamera(0);
    const measured = measure();
    aimCamera(closeness);
    return measured;
  }

  return {
    showCar(shown) {
      empty(stand);
      const car = standing(shown);
      car.updateMatrixWorld(true);
      carBox.setFromObject(car);
      stand.add(car);
      if (carId !== null && carId !== shown.car.id) hop = 0;
      carId = shown.car.id;
    },
    showShelf(cars) {
      shelfCars = cars;
      fillShelf();
    },
    showPots(colors, open) {
      if (open === openPot && colors.join() === potColors.join()) return;
      potColors = colors;
      openPot = open;
      drawPots();
    },
    setView(next, away = false) {
      if (next !== view) turnGoal = REST_TURN;
      view = next;
      potsAway = away || next === 'parts';
    },
    shiftParts(pixels) {
      partsShift = pixels;
    },
    turnBy(radians) {
      turnGoal += radians;
    },
    render(renderer, dt) {
      fitWindow();
      const instant = reducedMotion();
      const goal = view === 'parts' ? 1 : 0;
      closeness = instant ? goal : settle(closeness, goal, dt, CAMERA_RATE);
      turn = instant ? turnGoal : settle(turn, turnGoal, dt, TURN_RATE);
      hop = instant ? 1 : Math.min(1, hop + dt * HOP_RATE);
      pots.update(dt, potsAway, instant);
      stand.rotation.y = turn;
      stand.position.y = MAT.y + Math.sin(hop * Math.PI) * HOP_HEIGHT;
      aimCamera(closeness);
      renderer.render(scene, camera);
    },
    partSpots: () => spotsOnCar(turn, stand.position.y),
    restingPartSpots() {
      aimCamera(1);
      const spots = spotsOnCar(REST_TURN, MAT.y);
      aimCamera(closeness);
      return spots;
    },
    potSpots: () => inPaintView(() => pots.spots().map(onScreen)),
    shelfSpots: () =>
      inPaintView(() => shelf.children.map((car) => onScreen(car.position.clone()))),
    get shelfSize() {
      return (innerWidth < innerHeight ? TALL : WIDE).shelf.size;
    },
    dispose() {
      pots.dispose();
      disposeObject(scene);
    },
  };
}
