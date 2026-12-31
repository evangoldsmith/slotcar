// The row of paint pots at the front of the bench, one per color, the chosen
// one open. They slide off to both sides when the player isn't painting: the
// ones nearest the edge go first, and come back last.

import * as THREE from 'three';
import { disposeObject } from '../dispose';
import { createPaints, group, paintPot } from './props';

export interface PotLayout {
  /** Pots per row. */
  columns: number;
  /** Distance between pots in a row, and between rows, units. */
  gap: number;
  rowGap: number;
  scale: number;
  /** How far forward the first row stands. */
  z: number;
}

/** How far a pot slides to be out of sight, units, and how high it hops on the way. */
const SLIDE = 7.5;
const HOP = 0.25;
const LEAN = 0.35;
/** How fast pots move, per second: the slowest, and what the first to go adds. */
const SLOWEST_RATE = 2.9;
const EXTRA_RATE = 3;
const DONE = 0.002;

interface Pot {
  body: THREE.Group;
  home: THREE.Vector3;
  /** 0 on the bench, 1 out of sight. */
  gone: number;
}

export interface PaintPots {
  readonly root: THREE.Group;
  /** Shows these colors with `open` (an index, or -1 for none) open. */
  show(colors: readonly string[], open: number, layout: PotLayout): void;
  /** Slides them in or out; true while any still moves. `instant` skips the slide. */
  update(dt: number, away: boolean, instant: boolean): boolean;
  /** The middle of each pot at rest, for placing the buttons over them. */
  spots(): THREE.Vector3[];
  dispose(): void;
}

export function createPaintPots(): PaintPots {
  const root = new THREE.Group();
  let pots: Pot[] = [];
  let edge = 1;

  function clear(): void {
    disposeObject(root);
    root.clear();
  }

  return {
    root,
    show(colors, open, layout) {
      const before = pots;
      clear();
      edge = Math.max(0.001, ((layout.columns - 1) / 2) * layout.gap);
      const paints = createPaints();
      pots = colors.map((color, i) => {
        const x = ((i % layout.columns) - (layout.columns - 1) / 2) * layout.gap;
        const z = layout.z + Math.floor(i / layout.columns) * layout.rowGap;
        const body = group(root, x, 0, z, layout.scale);
        paintPot(paints, body, new THREE.Color(color).getHex(), i === open);
        return { body, home: new THREE.Vector3(x, 0, z), gone: before[i]?.gone ?? 0 };
      });
    },
    update(dt, away, instant) {
      const goal = away ? 1 : 0;
      let moving = false;
      for (const pot of pots) {
        const { body, home } = pot;
        const fromMiddle = Math.abs(home.x) / edge;
        const eager = away ? fromMiddle : 1 - fromMiddle;
        const rate = SLOWEST_RATE + EXTRA_RATE * eager;
        pot.gone += (goal - pot.gone) * (1 - Math.exp(-dt * rate));
        if (instant || Math.abs(goal - pot.gone) < DONE) pot.gone = goal;
        else moving = true;
        const share = pot.gone * pot.gone * (3 - 2 * pot.gone);
        const side = home.x < 0 ? -1 : 1;
        const arc = Math.sin(share * Math.PI);
        body.position.set(home.x + side * share * SLIDE, arc * HOP, home.z);
        body.rotation.z = -side * arc * LEAN;
        body.visible = pot.gone < 1;
      }
      return moving;
    },
    spots: () => pots.map(({ home, body }) => home.clone().setY(0.3 * body.scale.y)),
    dispose: clear,
  };
}
