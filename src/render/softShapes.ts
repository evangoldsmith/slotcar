// Building blocks for soft, rounded models (the Living Room's furniture and
// Theme Park's rides): soft-edged boxes, matte and shiny materials, a
// canvas texture helper, striped textures and a way to place a mesh in a
// group. These use smooth shading, unlike the flat-shaded outdoor props.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Bevel steps on a soft box's rounded edges. */
const BEVEL_SEGMENTS = 3;
const CURVE_SEGMENTS = 4;
/** Sharpness of the texture when seen at a glancing angle. */
const TEXTURE_ANISOTROPY = 4;

/** A box of the given size with rounded edges of radius `radius`, centered on its origin. */
export function softBox(
  width: number,
  height: number,
  depth: number,
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const r = Math.min(radius, width / 2 - 0.01, height / 2 - 0.01, depth / 2 - 0.01);
  const shape = new THREE.Shape();
  const x = -(width / 2 - r);
  const y = -(height / 2 - r);
  shape.moveTo(x, y);
  shape.lineTo(-x, y);
  shape.lineTo(-x, -y);
  shape.lineTo(x, -y);
  shape.lineTo(x, y);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - 2 * r),
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: BEVEL_SEGMENTS,
    curveSegments: CURVE_SEGMENTS,
  });
  geometry.center();
  // Weld the extrusion's seams so the bevels shade as one smooth surface.
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  const smooth = mergeVertices(geometry);
  geometry.dispose();
  smooth.computeVertexNormals();
  return shadowed(new THREE.Mesh(smooth, material));
}

/** Matte material for fabric, fur, paper and paint. */
export function matte(color: THREE.ColorRepresentation): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color });
}

/** Material with a highlight for wood, plastic, metal and glass. */
export function shiny(color: THREE.ColorRepresentation, shininess = 60): THREE.MeshPhongMaterial {
  return new THREE.MeshPhongMaterial({ color, shininess, specular: 0x333333 });
}

/** A texture drawn on a canvas of the given size. */
export function canvasTexture(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) draw(context, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = TEXTURE_ANISOTROPY;
  return texture;
}

/** Makes a mesh cast and receive shadows. */
export function shadowed<T extends THREE.Object3D>(object: T): T {
  object.traverse((part) => {
    part.castShadow = true;
    part.receiveShadow = true;
  });
  return object;
}

/** Adds `object` to `parent` at (x, y, z) and returns it. */
export function put<T extends THREE.Object3D>(
  object: T,
  x: number,
  y: number,
  z: number,
  parent: THREE.Object3D,
): T {
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

/** A mesh of `geometry` in `material`, casting and receiving shadows. */
export function part(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  return shadowed(new THREE.Mesh(geometry, material));
}

/** A sphere stretched to the given radii. */
export function ellipsoid(
  radiusX: number,
  radiusY: number,
  radiusZ: number,
  material: THREE.Material,
  segments = 16,
): THREE.Mesh {
  const mesh = part(new THREE.SphereGeometry(1, segments, Math.round(segments * 0.75)), material);
  mesh.scale.set(radiusX, radiusY, radiusZ);
  return mesh;
}

/** Alternating stripes of two colors, `count` in all, running across or down. */
export function stripeTexture(
  first: string,
  second: string,
  count: number,
  vertical: boolean,
): THREE.CanvasTexture {
  return canvasTexture(256, 64, (c, w, h) => {
    for (let i = 0; i < count; i++) {
      c.fillStyle = i % 2 ? second : first;
      if (vertical) c.fillRect((i * w) / count, 0, w / count + 1, h);
      else c.fillRect(0, (i * h) / count, w, h / count + 1);
    }
  });
}

/** A text sign: `text` centered in `color` on `background`. */
export function signTexture(
  text: string,
  background: string,
  color: string,
  width = 512,
  height = 72,
): THREE.CanvasTexture {
  return canvasTexture(width, height, (c, w, h) => {
    c.fillStyle = background;
    c.fillRect(0, 0, w, h);
    c.fillStyle = color;
    c.font = `bold ${Math.round(h * 0.62)}px sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + 2);
  });
}
