// The ground of a mountain track as flat-shaded triangles: a fine square
// around the track from the shaped height (with the road's ledges cut in) and
// a coarse ring out to the surrounding peaks from the natural height. Each
// triangle is colored by how high and how steep it is: green low down, scrub,
// grey rock, rock faces where it is steep, snow on the tops.

import * as THREE from 'three';
import type { HeightField } from '../../sim/terrain';
import type { TerrainData } from '../../sim/trackData';

/** The outer ring skips triangles this far inside the inner square's edge, units. */
const OUTER_OVERLAP = 4;

type Colors = TerrainData['colors'];

/** Picks a triangle's color from its average height and how upright its normal is. */
function colorFor(height: number, normalY: number, colors: Colors): string {
  if (height > colors.snowAbove) return colors.snow;
  if (normalY < colors.steepNormalY) return colors.steep;
  const [low, grass, scrub, rock] = colors.bands;
  if (height < low) return colors.low;
  if (height < grass) return colors.grass;
  if (height < scrub) return colors.scrub;
  if (height < rock) return colors.rock;
  return colors.snow;
}

/**
 * A square of terrain `size` wide with `segments` quads a side, its height
 * from `height`, colored per triangle. Triangles whose center `skip` returns
 * true for are left out.
 */
function terrainPatch(
  size: number,
  segments: number,
  height: HeightField,
  colors: Colors,
  skip?: (x: number, z: number) => boolean,
): THREE.Mesh {
  const plane = new THREE.PlaneGeometry(size, size, segments, segments);
  plane.rotateX(-Math.PI / 2);
  const grid = plane.attributes.position as THREE.BufferAttribute;
  for (let v = 0; v < grid.count; v++) grid.setY(v, height(grid.getX(v), grid.getZ(v)));
  const triangles = plane.toNonIndexed().attributes.position as THREE.BufferAttribute;
  plane.dispose();

  const positions: number[] = [];
  const vertexColors: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const palette = new Map<string, THREE.Color>();
  for (let v = 0; v < triangles.count; v += 3) {
    a.fromBufferAttribute(triangles, v);
    b.fromBufferAttribute(triangles, v + 1);
    c.fromBufferAttribute(triangles, v + 2);
    if (skip?.((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3)) continue;
    const normalY = Math.abs(ab.subVectors(b, a).cross(ac.subVectors(c, a)).normalize().y);
    const key = colorFor((a.y + b.y + c.y) / 3, normalY, colors);
    let color = palette.get(key);
    if (!color) {
      color = new THREE.Color(key);
      palette.set(key, color);
    }
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let k = 0; k < 3; k++) vertexColors.push(color.r, color.g, color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  mesh.receiveShadow = true;
  return mesh;
}

/** Adds the inner and outer terrain. `shaped` is the ground with ledges; `natural` the bare hill. */
export function addTerrain(
  scene: THREE.Scene,
  terrain: TerrainData,
  shaped: HeightField,
  natural: HeightField,
): void {
  const { inner, outer } = terrain.mesh;
  scene.add(terrainPatch(inner.size, inner.segments, shaped, terrain.colors));
  const half = inner.size / 2 - OUTER_OVERLAP;
  scene.add(
    terrainPatch(
      outer.size,
      outer.segments,
      (x, z) => natural(x, z) - outer.lower,
      terrain.colors,
      (x, z) => Math.abs(x) < half && Math.abs(z) < half,
    ),
  );
}
