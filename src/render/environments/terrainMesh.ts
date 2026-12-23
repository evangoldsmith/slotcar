// The ground of a mountain track: a fine square around the track from the
// shaped height (with the road's ledges cut in) and a coarse ring out to the
// surrounding peaks from the natural height. What covers it is chosen for
// every pixel by height and slope, with ragged edges: grass low down, dry
// scrub, grey rock, rock faces wherever it is steep, snow on the tops.

import * as THREE from 'three';
import { chunked } from '../chunks';
import type { HeightField } from '../../sim/terrain';
import type { TerrainData } from '../../sim/trackData';
import { byDetail } from '../detail';
import { rockNoise } from '../desert/rock';
import { grassTexture, patchTexture, rockTexture, snowTexture } from '../textures/ground';

/** The outer ring skips triangles this far inside the inner square's edge, units. */
const OUTER_OVERLAP = 4;
/** The far peaks get ridges this share of their height deep, from this far out, units. */
const RIDGE_SHARE = 0.34;
const RIDGES_FROM = 235;
const RIDGE_FADE = 60;
/** Pictures cover this much ground, units. */
const GRASS_TILE = 7;
const ROCK_TILE = 9;
const SNOW_TILE = 12;

/** The ground is drawn in squares this wide, near and far, units. */
const INNER_CHUNK = 38;
const OUTER_CHUNK = 380;

type Colors = TerrainData['colors'];

/** One material for all of it: grass, scrub, rock and snow by height and slope. */
function terrainMaterial(colors: Colors, far: boolean): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ flatShading: far });
  const [, , scrub, rock] = colors.bands;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uGrass: { value: grassTexture(0x679647) },
      uRock: { value: rockTexture(0x7a7e84) },
      uSnow: { value: snowTexture() },
      uPatches: { value: patchTexture() },
      // Where scrub, rock and snow take over, and how steep bare rock is.
      uBands: { value: new THREE.Vector4(colors.bands[1], scrub, rock, colors.steepNormalY) },
    });
    shader.vertexShader =
      'varying vec3 vPlace;\nvarying vec3 vUpward;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPlace = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvUpward = normal;',
      );
    shader.fragmentShader =
      `varying vec3 vPlace;
varying vec3 vUpward;
uniform sampler2D uGrass;
uniform sampler2D uRock;
uniform sampler2D uSnow;
uniform sampler2D uPatches;
uniform vec4 uBands;
` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `vec3 upward = normalize( vUpward );
vec2 broad = texture2D( uPatches, vPlace.xz * 0.011 ).rg;
vec2 fine = texture2D( uPatches, vPlace.xz * 0.083 + 0.4 ).rg;
float ragged = ( broad.r - 0.5 ) * 7.0 + ( fine.r - 0.5 ) * 5.0;
float height = vPlace.y + ragged;

vec3 grass = mix( texture2D( uGrass, vPlace.xz * ${(1 / GRASS_TILE).toFixed(4)} ).rgb,
  texture2D( uGrass, vPlace.zx * ${(0.21 / GRASS_TILE).toFixed(4)} ).rgb, 0.35 );
grass *= mix( vec3( 0.8, 0.9, 0.78 ), vec3( 1.15, 1.08, 0.96 ), smoothstep( 0.34, 0.66, broad.g ) );
vec3 scrub = mix( grass, vec3( dot( grass, vec3( 0.33 ) ) ) * vec3( 1.22, 1.12, 0.82 ), 0.68 );

// Rock is laid on from three sides, so cliffs don't smear.
vec3 side = pow( abs( upward ), vec3( 4.0 ) );
side /= side.x + side.y + side.z;
vec3 rock = texture2D( uRock, vPlace.zy * ${(1 / ROCK_TILE).toFixed(4)} ).rgb * side.x
  + texture2D( uRock, vPlace.xz * ${(1 / ROCK_TILE).toFixed(4)} ).rgb * side.y
  + texture2D( uRock, vPlace.xy * ${(1 / ROCK_TILE).toFixed(4)} ).rgb * side.z;
rock *= 0.92 + 0.12 * sin( vPlace.y * 1.9 + fine.r * 5.0 + broad.r * 6.0 );
rock *= mix( 0.86, 1.14, broad.g );
vec3 snow = texture2D( uSnow, vPlace.xz * ${(1 / SNOW_TILE).toFixed(4)} ).rgb;

float bare = 1.0 - smoothstep( uBands.w - 0.1, uBands.w + 0.12, upward.y + ( fine.g - 0.5 ) * 0.34 );
vec3 ground = mix( grass, scrub, smoothstep( uBands.x - 1.0, uBands.x + 4.0, height ) );
ground = mix( ground, rock, smoothstep( uBands.y - 0.6, uBands.y + 1.6, height ) );
ground = mix( ground, rock, bare );
float cover = smoothstep( uBands.z - 3.4, uBands.z - 1.6, height ) * smoothstep( 0.46, 0.68, upward.y + ( fine.g - 0.5 ) * 0.2 );
ground = mix( ground, snow, cover );
diffuseColor.rgb *= ground;`,
      );
  };
  material.customProgramCacheKey = () => `terrain ${far}`;
  return material;
}

/**
 * A square of terrain `size` wide with `segments` quads a side, its height
 * from `height`. Quads whose center `skip` returns true for are left out.
 */
function terrainPatch(
  size: number,
  segments: number,
  height: HeightField,
  material: THREE.Material,
  skip?: (x: number, z: number) => boolean,
): THREE.Mesh {
  const row = segments + 1;
  const positions = new Float32Array(row * row * 3);
  for (let j = 0; j < row; j++) {
    for (let i = 0; i < row; i++) {
      const x = (i / segments - 0.5) * size;
      const z = (j / segments - 0.5) * size;
      positions.set([x, height(x, z), z], (j * row + i) * 3);
    }
  }
  const indices: number[] = [];
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const x = ((i + 0.5) / segments - 0.5) * size;
      const z = ((j + 0.5) / segments - 0.5) * size;
      if (skip?.(x, z)) continue;
      const a = j * row + i;
      const [b, c, d] = [a + 1, a + row, a + row + 1];
      // Cut each square along its flatter diagonal, so slopes don't show saw teeth.
      const y = (v: number) => positions[v * 3 + 1];
      if (Math.abs(y(a) - y(d)) < Math.abs(y(b) - y(c))) indices.push(a, c, d, a, d, b);
      else indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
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
  scene.add(
    chunked(
      terrainPatch(
        inner.size,
        Math.round(inner.segments * byDetail(1.1, 0.75)),
        shaped,
        terrainMaterial(terrain.colors, false),
      ),
      INNER_CHUNK,
    ),
  );
  const half = inner.size / 2 - OUTER_OVERLAP;
  const ridged: HeightField = (x, z) => {
    const h = natural(x, z);
    const out = Math.min(1, Math.max(0, (Math.hypot(x, z) - RIDGES_FROM) / RIDGE_FADE));
    if (out === 0) return h - outer.lower;
    const ridge = rockNoise(x, 0, z, 46) + rockNoise(x + 90, 0, z, 17) * 0.45;
    return h * (1 + ridge * RIDGE_SHARE * out) + ridge * 2 * out - outer.lower;
  };
  scene.add(
    chunked(
      terrainPatch(
        outer.size,
        Math.round(outer.segments * byDetail(1, 0.8)),
        ridged,
        terrainMaterial(terrain.colors, true),
        (x, z) => Math.abs(x) < half && Math.abs(z) < half,
      ),
      OUTER_CHUNK,
    ),
  );
}
