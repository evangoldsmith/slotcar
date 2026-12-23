// Fills the empty stretches beside a track: standing crowds several rows
// deep behind ad boards and railings, tire walls and arrow boards on the
// outside of sharp bends, marshal posts, floodlight masts, feather flags and
// a few stalls and vehicles further back. Only free ground is used (see
// site.ts), and everything comes from a seed, so every player sees the same.

import type { CrowdFan } from './crowds';
import { createRng } from './rng';
import type { Site } from './site';
import type { Track } from './track';
import type { Vec2 } from './vec';

export interface TracksideOptions {
  seed: number;
  /** The crowd's front line is this far from the centerline, units. */
  line: number;
  /** Most rows of fans. */
  rows: number;
  /** Share of the free roadside that gets a crowd, 0 to 1. */
  crowdShare: number;
  /** Boards and railings along the crowd's front. */
  fences: boolean;
  tires: boolean;
  marshals: boolean;
  lights: boolean;
  /** Stalls and vehicles to find room for, in order. */
  stalls: readonly string[];
}

/** Something standing at a point, turned so its local −z faces the road. */
export interface Standing {
  at: Vec2;
  turn: number;
}

export interface FencePanel {
  from: Vec2;
  to: Vec2;
  kind: 'board' | 'railing';
  /** Unit vector away from the road. */
  away: Vec2;
  /** Picks the board's picture. */
  picture: number;
}

export interface TracksideLayout {
  fans: CrowdFan[];
  panels: FencePanel[];
  tires: Standing[];
  arrows: (Standing & { left: boolean })[];
  marshals: Standing[];
  lights: Standing[];
  featherFlags: Standing[];
  stalls: (Standing & { kind: string })[];
}

/** The road is walked in steps this long, units. */
const STEP = 0.5;
/** Fans: spacing along a row, first row's distance behind the line, and depth of a row, units. */
const FAN_SPACING = 0.62;
const FIRST_ROW = 0.6;
const ROW_DEPTH = 0.68;
const FAN_FILL = 0.86;
const FAN_JITTER = 0.2;
/** A crowd needs at least this many rows of room. */
const MIN_ROWS = 2;
/** Crowds and the gaps between them are this long, units. */
const CROWD_LENGTH = [9, 26] as const;
const GAP_LENGTH = [3, 9] as const;
/** Fence panels are about this long, units, and this share of them are ad boards. */
const PANEL_LENGTH = 2.4;
const BOARD_SHARE = 0.68;
/** Ground may rise or fall this much across one row, units: fans don't stand on cliffs. */
const MAX_ROW_STEP = 0.36;
/** Road raised more than this over the ground is a bridge, units. */
const MAX_RAISE = 0.35;
/** Tire walls stand where |curvature| passes this, 1/units, this far from the centerline and apart, units. */
const TIRE_CURVATURE = 0.07;
const TIRE_LINE = 4.05;
const TIRE_SPACING = 0.66;
/** Arrow boards behind the tires, on the sharpest part. */
const ARROW_CURVATURE = 0.1;
const ARROW_LINE = 4.75;
const ARROW_SPACING = 3;
/** Marshal posts and floodlights: spacing along the lap and distance from the centerline, units. */
const MARSHAL = { spacing: 46, line: 4.7, radius: 0.8 };
const LIGHT = { spacing: 34, line: 9.6, radius: 0.6 };
/** Stalls look for room this far from the road, units. */
const STALL_BAND = [12, 21] as const;
const STALL_RADIUS = 2.3;
const STALL_TRIES = 260;

interface Spot {
  x: number;
  z: number;
  /** Unit normal of the centerline. */
  nx: number;
  nz: number;
  curvature: number;
  grounded: boolean;
}

function walk(track: Track): Spot[] {
  const { cumulative, curvature, length } = track.centerLane;
  const spots: Spot[] = [];
  let i = 0;
  for (let along = 0; along < length; along += STEP) {
    while (i + 1 < track.centerline.length && cumulative[i + 1] <= along) i++;
    const p = track.centerline[i];
    const normal = track.normals[i];
    spots.push({
      x: p.x,
      z: p.z,
      nx: normal.x,
      nz: normal.z,
      curvature: curvature[i],
      grounded:
        track.bump[i] < MAX_RAISE &&
        !track.inTunnel[i] &&
        track.elevation[i] - track.terrain.height(p.x, p.z) < MAX_RAISE + 0.25,
    });
  }
  return spots;
}

export function tracksideLayout(
  track: Track,
  site: Site,
  options: TracksideOptions,
): TracksideLayout {
  const random = createRng(options.seed);
  const between = ([from, to]: readonly [number, number]) => from + random() * (to - from);
  const ground = track.terrain.height;
  const spots = walk(track);
  const layout: TracksideLayout = {
    fans: [],
    panels: [],
    tires: [],
    arrows: [],
    marshals: [],
    lights: [],
    featherFlags: [],
    stalls: [],
  };
  const place = (spot: Spot, side: number, out: number): Vec2 => ({
    x: spot.x + spot.nx * side * out,
    z: spot.z + spot.nz * side * out,
  });
  /** Room for something `radius` wide at `out` beside this spot, not crowding another stretch of road. */
  const open = (spot: Spot, side: number, out: number, radius: number): boolean => {
    if (!spot.grounded) return false;
    const at = place(spot, side, out);
    return site.roadDistance(at.x, at.z) >= out - 0.45 && site.isFree(at.x, at.z, radius);
  };
  const facing = (spot: Spot, side: number) => Math.atan2(spot.nx * side, spot.nz * side);

  if (options.tires) {
    for (const [line, spacing, limit, kind] of [
      [TIRE_LINE, TIRE_SPACING, TIRE_CURVATURE, 'tires'],
      [ARROW_LINE, ARROW_SPACING, ARROW_CURVATURE, 'arrows'],
    ] as const) {
      let since = Infinity;
      for (let i = 0; i < spots.length; i++) {
        const spot = spots[i];
        // The outside of a bend is against its curvature along the normal.
        const side = -Math.sign(spot.curvature) || 1;
        const last = spots[(i - 1 + spots.length) % spots.length];
        const a = place(last, side, line);
        const b = place(spot, side, line);
        since += Math.hypot(b.x - a.x, b.z - a.z);
        if (Math.abs(spot.curvature) < limit || since < spacing) continue;
        if (!open(spot, side, line, 0.25)) continue;
        since = 0;
        const standing = { at: b, turn: facing(spot, side) };
        if (kind === 'tires') layout.tires.push(standing);
        else layout.arrows.push({ ...standing, left: spot.curvature > 0 });
      }
    }
    for (const tire of layout.tires) site.claim(tire.at.x, tire.at.z, 0.35);
    for (const arrow of layout.arrows) site.claim(arrow.at.x, arrow.at.z, 0.3);
  }

  const alongTheLap = (
    { spacing, line, radius }: { spacing: number; line: number; radius: number },
    add: (standing: Standing) => void,
  ) => {
    const step = Math.round(spacing / STEP);
    let side = 1;
    for (let start = Math.floor(step / 2); start < spots.length; start += step) {
      // Look a little way along, on either side, for the first spot with room.
      search: for (let k = 0; k < step * 0.8; k += 3) {
        const spot = spots[(start + k) % spots.length];
        for (const s of [side, -side]) {
          if (!open(spot, s, line, radius)) continue;
          const at = place(spot, s, line);
          add({ at, turn: facing(spot, s) });
          site.claim(at.x, at.z, radius);
          side = -s;
          break search;
        }
      }
    }
  };
  if (options.marshals) alongTheLap(MARSHAL, (m) => layout.marshals.push(m));
  if (options.lights) alongTheLap(LIGHT, (l) => layout.lights.push(l));

  for (const side of [1, -1]) {
    // How many rows fit behind the line at each spot.
    const rooms = spots.map((spot) => {
      if (!open(spot, side, options.line, 0.3)) return 0;
      let rows = 0;
      let height = ground(...pair(place(spot, side, options.line)));
      while (rows < options.rows) {
        const out = options.line + FIRST_ROW + rows * ROW_DEPTH;
        if (!open(spot, side, out, 0.2)) break;
        const next = ground(...pair(place(spot, side, out)));
        if (Math.abs(next - height) > MAX_ROW_STEP) break;
        height = next;
        rows++;
      }
      return rows;
    });
    let i = 0;
    while (i < spots.length) {
      if (rooms[i] < MIN_ROWS) {
        i++;
        continue;
      }
      let end = i;
      while (end < spots.length && rooms[end] >= MIN_ROWS) end++;
      // A free stretch, cut into crowds with gaps between them.
      let at = i;
      while (at < end) {
        const crowd = random() < options.crowdShare;
        const length = Math.round(between(crowd ? CROWD_LENGTH : GAP_LENGTH) / STEP);
        const stop = Math.min(end, at + length);
        if (crowd && stop - at > 8) addCrowd(side, at, stop, rooms);
        at = stop + Math.round((crowd ? between(GAP_LENGTH) * 0.5 : 0) / STEP);
      }
      i = end;
    }
  }

  function addCrowd(side: number, from: number, to: number, rooms: readonly number[]): void {
    const line = spots.slice(from, to).map((spot) => place(spot, side, options.line));
    const travelled = [0];
    for (let k = 1; k < line.length; k++) {
      travelled.push(
        travelled[k - 1] + Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z),
      );
    }
    const total = travelled[travelled.length - 1];
    /** The line's point, spot and room at a distance along it. */
    const along = (distance: number) => {
      let k = 1;
      while (k < line.length - 1 && travelled[k] < distance) k++;
      const t = Math.min(
        1,
        Math.max(
          0,
          (distance - travelled[k - 1]) / Math.max(1e-6, travelled[k] - travelled[k - 1]),
        ),
      );
      return {
        x: line[k - 1].x + (line[k].x - line[k - 1].x) * t,
        z: line[k - 1].z + (line[k].z - line[k - 1].z) * t,
        spot: spots[from + k],
        room: Math.min(rooms[from + k - 1], rooms[from + k]),
      };
    };
    for (let row = 0; row < options.rows; row++) {
      const back = FIRST_ROW + row * ROW_DEPTH;
      for (let d = 0.3 + (row % 2) * (FAN_SPACING / 2); d < total - 0.2; d += FAN_SPACING) {
        // The back rows thin out toward the crowd's ends.
        const ends = Math.min(d, total - d) / (1 + row * 0.9);
        const fill = random();
        const [jx, jz] = [(random() - 0.5) * FAN_JITTER, (random() - 0.5) * FAN_JITTER];
        const here = along(d + jx);
        if (row >= here.room || fill >= FAN_FILL || ends < 0.35) continue;
        const { nx, nz } = here.spot;
        const out = back + jz;
        const at = { x: here.x + nx * side * out, z: here.z + nz * side * out };
        layout.fans.push({ at, facing: Math.atan2(nx * side, nz * side) });
      }
    }
    if (options.fences) {
      const count = Math.max(1, Math.round(total / PANEL_LENGTH));
      for (let k = 0; k < count; k++) {
        const a = along((total * k) / count);
        const b = along((total * (k + 1)) / count);
        layout.panels.push({
          from: { x: a.x, z: a.z },
          to: { x: b.x, z: b.z },
          away: { x: a.spot.nx * side, z: a.spot.nz * side },
          kind: random() < BOARD_SHARE ? 'board' : 'railing',
          picture: Math.floor(random() * 1000),
        });
      }
      for (const end of [0, total]) {
        const { x, z, spot } = along(end);
        layout.featherFlags.push({ at: { x, z }, turn: facing(spot, side) });
      }
    }
    for (let d = 0; d <= total; d += 0.5) {
      const { x, z, spot, room } = along(d);
      for (let out = 0; out <= FIRST_ROW + room * ROW_DEPTH; out += 0.5) {
        site.claim(x + spot.nx * side * out, z + spot.nz * side * out, 0.4);
      }
    }
  }

  for (const kind of options.stalls) {
    for (let k = 0; k < STALL_TRIES; k++) {
      const spot = spots[Math.floor(random() * spots.length)];
      const side = random() < 0.5 ? 1 : -1;
      const out = between(STALL_BAND);
      const at = place(spot, side, out);
      if (site.roadDistance(at.x, at.z) < out - 1.5 || !site.isFree(at.x, at.z, STALL_RADIUS)) {
        continue;
      }
      const height = ground(at.x, at.z);
      const slope = [1.6, -1.6].some(
        (d) =>
          Math.abs(ground(at.x + d, at.z) - height) > 0.35 ||
          Math.abs(ground(at.x, at.z + d) - height) > 0.35,
      );
      if (slope) continue;
      layout.stalls.push({ at, turn: facing(spot, side), kind });
      site.claim(at.x, at.z, STALL_RADIUS);
      break;
    }
  }
  return layout;
}

const pair = (p: Vec2): [number, number] => [p.x, p.z];
