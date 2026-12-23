// Finer bodywork for the car models: lofts whose lines curve smoothly from
// section to section, and thin skins laid over them, so glass, panel seams and
// lamps follow the shape of the body instead of being stuck on as boxes.

import * as THREE from 'three';
import { addLoft, addMesh, type LoftOptions, type LoftSection } from './parts';

export type Pair = readonly [number, number];
/** Two edges of a skin: lists of points, the same number in each, in a surface's own coordinates. */
export type Edges = readonly [readonly Pair[], readonly Pair[]];
/** A point on a car's right half for a pair of coordinates. */
export type Surface = (p: Pair) => THREE.Vector3;

export interface SoftLoftOptions extends LoftOptions {
  /** Curve the lines between sections; straight when left out. */
  smooth?: boolean;
  /** How many of the outline's sharpest corners to round off along the whole length. */
  round?: number;
}

/** Sections are added at most this far apart, along the car. */
const SECTION_STEP = 0.05;
/** How far from a corner its rounding starts, at most. */
const ROUNDING = 0.028;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPair = (a: Pair, b: Pair, t: number): Pair => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/**
 * A value between two sections on a curve that passes through every section
 * and never overshoots one (monotone cubic), so steps and flares stay crisp.
 */
function curve(zs: readonly number[], values: readonly number[], i: number, t: number): number {
  const slope = (k: number) => (values[k + 1] - values[k]) / (zs[k + 1] - zs[k]);
  const tangent = (k: number) => {
    if (k === 0 || k === zs.length - 1) return slope(Math.min(k, zs.length - 2));
    const [before, after] = [slope(k - 1), slope(k)];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const h = zs[i + 1] - zs[i];
  const [t2, t3] = [t * t, t * t * t];
  return (
    (2 * t3 - 3 * t2 + 1) * values[i] +
    (t3 - 2 * t2 + t) * h * tangent(i) +
    (3 * t2 - 2 * t3) * values[i + 1] +
    (t3 - t2) * h * tangent(i + 1)
  );
}

/** The outline corners that turn the most, measured over all sections. */
function sharpest(loft: readonly LoftSection[], count: number): number[] {
  const turn = (i: number) =>
    loft.reduce((sum, { outline }) => {
      const [a, b, c] = [outline[i - 1], outline[i], outline[i + 1]];
      const angle = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
      return sum + Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
    }, 0);
  return loft[0].outline
    .map((_, i) => i)
    .slice(1, -1)
    .sort((a, b) => turn(b) - turn(a))
    .slice(0, count);
}

/** The sections a soft loft is really built from. */
export function shapeOf(
  loft: readonly LoftSection[],
  { smooth = false, round = 0 }: SoftLoftOptions = {},
): LoftSection[] {
  const zs = loft.map((s) => s.z);
  const fine = loft.slice(0, -1).flatMap((section, i) => {
    const steps = Math.max(1, Math.ceil(Math.abs(zs[i + 1] - zs[i]) / SECTION_STEP));
    return Array.from({ length: steps }, (_, k): LoftSection => {
      const t = k / steps;
      const at = (j: number, axis: 0 | 1) =>
        smooth
          ? curve(
              zs,
              loft.map((s) => s.outline[j][axis]),
              i,
              t,
            )
          : mix(section.outline[j][axis], loft[i + 1].outline[j][axis], t);
      return {
        z: mix(zs[i], zs[i + 1], t),
        outline: section.outline.map((_point, j): Pair => [at(j, 0), at(j, 1)]),
      };
    });
  });
  fine.push(loft[loft.length - 1]);
  const corners = new Set(sharpest(loft, round));
  if (corners.size === 0) return fine;
  return fine.map(({ z, outline }) => ({
    z,
    outline: outline.flatMap((p, i): Pair[] => {
      if (!corners.has(i)) return [p];
      const toward = (q: Pair) => {
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        return mixPair(p, q, length > 0 ? Math.min(0.3, ROUNDING / length) : 0);
      };
      return [toward(outline[i - 1]), toward(outline[i + 1])];
    }),
  }));
}

/** Each flat-shaded paint's version that uses blended normals, shared by all of a car's lofts. */
const soft = new WeakMap<THREE.Material, THREE.Material>();
function softened(material: THREE.Material): THREE.Material {
  if (!(material instanceof THREE.MeshPhongMaterial)) return material;
  const found = soft.get(material);
  if (found) return found;
  const made = material.clone();
  made.flatShading = false;
  soft.set(material, made);
  return made;
}

/** Facets that meet at less than this angle are shaded as one curved surface. */
const CREASE_COS = Math.cos((24 * Math.PI) / 180);

/** Blends shading across shallow angles and leaves real edges crisp. */
function softenNormals(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // Each triangle's normal, as long as the triangle is large, so slivers count for little.
  const faces: THREE.Vector3[] = [];
  const around = new Map<string, number[]>();
  const keys: string[] = [];
  for (let v = 0; v < position.count; v++) {
    const key = [position.getX(v), position.getY(v), position.getZ(v)]
      .map((n) => Math.round(n * 1e4))
      .join();
    keys.push(key);
    around.set(key, [...(around.get(key) ?? []), Math.floor(v / 3)]);
  }
  for (let v = 0; v < position.count; v += 3) {
    a.fromBufferAttribute(position, v);
    b.fromBufferAttribute(position, v + 1).sub(a);
    c.fromBufferAttribute(position, v + 2).sub(a);
    faces.push(new THREE.Vector3().crossVectors(b, c));
  }
  const sum = new THREE.Vector3();
  for (let v = 0; v < position.count; v++) {
    const own = faces[Math.floor(v / 3)];
    sum.set(0, 0, 0);
    for (const f of around.get(keys[v]) ?? []) {
      const face = faces[f];
      if (face.dot(own) >= CREASE_COS * face.length() * own.length()) sum.add(face);
    }
    if (sum.lengthSq() > 0) normal.setXYZ(v, ...sum.normalize().toArray());
  }
}

/** A loft with finer, optionally curved and rounded, bodywork. Takes the same sections as addLoft. */
export function addSoftLoft(
  parent: THREE.Object3D,
  material: THREE.Material,
  sections: readonly LoftSection[],
  options: SoftLoftOptions = {},
): THREE.Mesh {
  const shape = shapeOf(sections, options);
  const loft = addLoft(parent, softened(material), shape, { arches: options.arches });
  softenNormals(loft.geometry);
  return loft;
}

/** The outline of a finished shape at any z. */
function outlineAt(shape: readonly LoftSection[], z: number): Pair[] {
  const found = shape.findIndex((s) => s.z <= z);
  const i = found < 0 ? shape.length - 1 : Math.max(1, found);
  const t = (z - shape[i - 1].z) / (shape[i].z - shape[i - 1].z);
  return shape[i - 1].outline.map((p, k) => mixPair(p, shape[i].outline[k], t));
}

/** The top of a soft loft, at (x, z). */
export function topOf(loft: readonly LoftSection[], options?: SoftLoftOptions): Surface {
  const shape = shapeOf(loft, options);
  return ([x, z]) => {
    const outline = outlineAt(shape, z);
    let k = outline.length - 2;
    while (k > 0 && outline[k][0] < Math.abs(x)) k--;
    const [a, b] = [outline[k], outline[k + 1]];
    return new THREE.Vector3(x, mix(a[1], b[1], (Math.abs(x) - a[0]) / (b[0] - a[0])), z);
  };
}

/** The side of a soft loft, at (z, y). */
export function sideOf(loft: readonly LoftSection[], options?: SoftLoftOptions): Surface {
  const shape = shapeOf(loft, options);
  return ([z, y]) => {
    const outline = outlineAt(shape, z);
    let k = 0;
    while (k < outline.length - 2 && outline[k + 1][1] < y) k++;
    const [a, b] = [outline[k], outline[k + 1]];
    return new THREE.Vector3(mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])), y, z);
  };
}

/**
 * A straight loft in its own terms, at (section, outline point): (0.5, 2) is
 * halfway between the first two sections on the third outline point. Points
 * past the top center carry on down the left side. Panes given this way keep
 * to their pillars when the loft's sections change.
 */
export function paneOf(loft: readonly LoftSection[]): Surface {
  const last = loft[0].outline.length - 1;
  return ([s, point]) => {
    const i = Math.min(loft.length - 2, Math.max(0, Math.floor(s)));
    const mirrored = point > last;
    const at = mirrored ? 2 * last - point : point;
    const k = Math.min(last - 1, Math.max(0, Math.floor(at)));
    const on = (section: LoftSection) =>
      mixPair(section.outline[k], section.outline[k + 1], at - k);
    const [x, y] = mixPair(on(loft[i]), on(loft[i + 1]), s - i);
    return new THREE.Vector3(mirrored ? -x : x, y, mix(loft[i].z, loft[i + 1].z, s - i));
  };
}

/** Skins are cut into pieces about this size, so they bend with the body. */
const DRAPE_STEP = 0.045;
/** A point inside every car, for telling a surface's outside from its inside. */
const INSIDE = new THREE.Vector3(0, 0.25, -0.95);

/**
 * A thin skin over a surface, filling the area between two edges. Mirrored to
 * the left when `side` is -1. `lift` is how far it stands off the surface.
 */
export function drape(
  parent: THREE.Object3D,
  material: THREE.Material,
  side: number,
  surface: Surface,
  edges: Edges,
  lift = 0.006,
): THREE.Mesh {
  const gap = (a: Pair, b: Pair) => surface(a).distanceTo(surface(b));
  const cuts = edges[0]
    .slice(0, -1)
    .map((p, i) =>
      Math.max(
        1,
        Math.ceil(
          Math.max(gap(p, edges[0][i + 1]), gap(edges[1][i], edges[1][i + 1])) / DRAPE_STEP,
        ),
      ),
    );
  const [first, last] = edges.map((edge) => [
    ...cuts.flatMap((n, i) =>
      Array.from({ length: n }, (_, k) => mixPair(edge[i], edge[i + 1], k / n)),
    ),
    edge[edge.length - 1],
  ]);
  const rows = Math.max(
    1,
    Math.ceil(Math.max(...first.map((p, i) => gap(p, last[i]))) / DRAPE_STEP),
  );
  const e = 0.004;
  const lifted = (p: Pair): THREE.Vector3 => {
    const at = surface(p);
    const across = surface([p[0] + e, p[1]]).sub(surface([p[0] - e, p[1]]));
    const along = surface([p[0], p[1] + e]).sub(surface([p[0], p[1] - e]));
    const normal = across.cross(along).normalize();
    if (normal.dot(at.clone().sub(INSIDE)) < 0) normal.negate();
    return at.addScaledVector(normal, lift);
  };
  const grid = first.map((p, i) =>
    Array.from({ length: rows + 1 }, (_, row) => lifted(mixPair(p, last[i], row / rows))),
  );
  const triangles: THREE.Vector3[] = [];
  const add = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    const outward = normal.dot(a.clone().sub(INSIDE)) > 0;
    // Mirroring turns a triangle over, so the left side is wound the other way.
    const corners = outward === side > 0 ? [a, b, c] : [a, c, b];
    triangles.push(...corners.map((p) => new THREE.Vector3(side * p.x, p.y, p.z)));
  };
  for (let i = 0; i + 1 < grid.length; i++) {
    for (let row = 0; row < rows; row++) {
      add(grid[i][row], grid[i + 1][row], grid[i][row + 1]);
      add(grid[i + 1][row], grid[i + 1][row + 1], grid[i][row + 1]);
    }
  }
  const middle = new THREE.Box3().setFromPoints(triangles).getCenter(new THREE.Vector3());
  const geometry = new THREE.BufferGeometry().setFromPoints(triangles);
  geometry.translate(-middle.x, -middle.y, -middle.z);
  geometry.computeVertexNormals();
  softenNormals(geometry);
  return addMesh(parent, geometry, softened(material), middle.x, middle.y, middle.z);
}

/** A strip of the given width along a path, for seams and trim. */
export function strip(path: readonly Pair[], width: number): Edges {
  const side = (way: number) =>
    path.map((p, i): Pair => {
      const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const offset = (way * width) / 2 / length;
      return [p[0] - (b[1] - a[1]) * offset, p[1] + (b[0] - a[0]) * offset];
    });
  return [side(-1), side(1)];
}

/** A round patch. */
export function disc([a, b]: Pair, radius: number): Edges {
  const angles = [0, 30, 60, 90, 120, 150, 180].map((deg) => (deg * Math.PI) / 180);
  const edge = (way: number) =>
    angles.map((t): Pair => [a - Math.cos(t) * radius, b + way * Math.sin(t) * radius]);
  return [edge(-1), edge(1)];
}
