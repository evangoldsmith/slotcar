// The grandstand beside the main straight: four stepped tiers of colorful
// box "fans" under a blue roof. Which seats are filled, and in what color,
// comes from the shared scenery generator.

import * as THREE from 'three';
import type { Rng } from '../../sim/rng';
import { flatMaterial } from '../materials';

const POSITION = new THREE.Vector3(-8, 0, 33.5);
const TIERS = 4;
const TIER_WIDTH = 30;
const TIER_DEPTH = 2;
/** Each tier is this much taller than the one in front, units. */
const TIER_RISE = 0.8;
const TIER_COLOR = 0xd9d2c2;
const SEATS_PER_TIER = 22;
const SEAT_SPACING = 1.33;
/** Random sideways jitter of each fan, units. */
const SEAT_JITTER = 0.3;
const FIRST_SEAT_X = -14;
/** Chance that a seat has a fan in it. */
const SEAT_FILL_CHANCE = 0.75;
const FAN_COLORS = [0xff5a4e, 0x3a7bff, 0xffd23f, 0xffffff, 0x9b6bff, 0x2ec4b6];
const ROOF_COLOR = 0x3a7bff;
const ROOF_HEIGHT = 6.4;

export function addGrandstand(scene: THREE.Scene, random: Rng): void {
  const stand = new THREE.Group();
  for (let tier = 0; tier < TIERS; tier++) {
    const tierHeight = TIER_RISE + tier * TIER_RISE;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(TIER_WIDTH, tierHeight, TIER_DEPTH),
      flatMaterial(TIER_COLOR),
    );
    step.position.set(0, tierHeight / 2, tier * TIER_DEPTH);
    step.castShadow = step.receiveShadow = true;
    stand.add(step);

    for (let seat = 0; seat < SEATS_PER_TIER; seat++) {
      if (random() >= SEAT_FILL_CHANCE) continue;
      const fan = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.8, 0.5),
        flatMaterial(FAN_COLORS[Math.floor(random() * FAN_COLORS.length)]),
      );
      fan.position.set(
        FIRST_SEAT_X + seat * SEAT_SPACING + random() * SEAT_JITTER,
        tierHeight + 0.4,
        tier * TIER_DEPTH,
      );
      fan.castShadow = true;
      stand.add(fan);
    }
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(31, 0.3, 9), flatMaterial(ROOF_COLOR));
  roof.position.set(0, ROOF_HEIGHT, 3);
  roof.castShadow = true;
  stand.add(roof);
  for (const x of [-15, 15]) {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, ROOF_HEIGHT, 0.4),
      flatMaterial(0xffffff),
    );
    post.position.set(x, ROOF_HEIGHT / 2, 7.2);
    stand.add(post);
  }

  stand.position.copy(POSITION);
  scene.add(stand);
}
