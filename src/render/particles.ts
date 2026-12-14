// Dust puffs thrown up when a car deslots. Purely visual, so they use
// Math.random and the frame time rather than the sim's seeded generator.

import * as THREE from 'three';
import { flatMaterial } from './materials';

const PUFFS_PER_CRASH = 12;
const PUFF_COLOR = 0xf4efe4;
const PUFF_SIZE = 0.35;
/** Puffs start this far above the ground, units. */
const SPAWN_HEIGHT = 0.3;
/** Horizontal launch speed range, either way, units/s. */
const SPREAD_SPEED = 3;
const MIN_RISE_SPEED = 1;
const RISE_SPEED_RANGE = 4;
/** Downward pull on puffs, units/s². */
const PUFF_GRAVITY = 6;
/** Growth in scale per second. */
const GROWTH_RATE = 2.5;
/** Seconds until a puff has faded out and is removed. */
const LIFETIME = 0.8;

interface Puff {
  mesh: THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshLambertMaterial>;
  velocity: THREE.Vector3;
  age: number;
}

export interface DustPuffs {
  spawn(x: number, z: number): void;
  update(dt: number): void;
}

export function createDustPuffs(scene: THREE.Scene): DustPuffs {
  const geometry = new THREE.IcosahedronGeometry(PUFF_SIZE, 0);
  const material = flatMaterial(PUFF_COLOR, { transparent: true });
  const puffs: Puff[] = [];

  return {
    spawn(x, z) {
      for (let i = 0; i < PUFFS_PER_CRASH; i++) {
        const mesh = new THREE.Mesh(geometry, material.clone());
        mesh.position.set(x, SPAWN_HEIGHT, z);
        scene.add(mesh);
        const velocity = new THREE.Vector3(
          (Math.random() - 0.5) * 2 * SPREAD_SPEED,
          Math.random() * RISE_SPEED_RANGE + MIN_RISE_SPEED,
          (Math.random() - 0.5) * 2 * SPREAD_SPEED,
        );
        puffs.push({ mesh, velocity, age: 0 });
      }
    },
    update(dt) {
      for (let i = puffs.length - 1; i >= 0; i--) {
        const puff = puffs[i];
        puff.age += dt;
        puff.velocity.y -= PUFF_GRAVITY * dt;
        puff.mesh.position.addScaledVector(puff.velocity, dt);
        puff.mesh.scale.setScalar(1 + puff.age * GROWTH_RATE);
        puff.mesh.material.opacity = Math.max(0, 1 - puff.age / LIFETIME);
        if (puff.age > LIFETIME) {
          scene.remove(puff.mesh);
          puff.mesh.material.dispose();
          puffs.splice(i, 1);
        }
      }
    },
  };
}
