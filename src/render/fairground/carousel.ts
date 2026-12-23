// The carousel in the middle of Theme Park's big loop: a striped platform
// with steps, a mirrored center column, a striped canopy with a scalloped
// valance, light bulbs and a gold finial, and two rings of painted horses
// on gold poles that rise and fall as the platform turns.

import * as THREE from 'three';
import type { FairgroundScenery } from '../../sim/themes/fairgroundData';
import type { TrackData } from '../../sim/trackData';
import { mapToWorld } from '../../sim/trackData';
import {
  ellipsoid,
  fuse,
  matte,
  part,
  put,
  shadowed,
  shiny,
  softBox,
  stripeTexture,
} from '../softShapes';

/** Height of the horses' saddles at rest, and how fast they bob, radians per second. */
const HORSE_HEIGHT = 5.2;
const BOB_RATE = 2.2;
const CANOPY_HEIGHT = 12.1;
const ROOF_HEIGHT = 6.5;
const VALANCE_SCALLOPS = 24;
const POLE_HEIGHT = 9.6;
/** Ring radii, units in from the platform's edge. */
const OUTER_RING_INSET = 2.4;
const INNER_RING_INSET = 6.6;
const INNER_RING_OFFSET = 0.3;
/** Horse body, mane and saddle colors, in turn. */
const HORSE_COLORS: [number, number, number][] = [
  [0xffffff, 0xd9b45a, 0xff5a4e],
  [0xf6efe0, 0x8a5a33, 0x3a7bff],
  [0x8a6a4a, 0x2b2f3a, 0xffd23f],
  [0x2b2f3a, 0xffffff, 0x4f9a5a],
];

type Carousel = NonNullable<FairgroundScenery['carousel']>;

/** A carousel horse mid-gallop, facing +z, its saddle at the origin's height. */
function horse([body, mane, saddle]: [number, number, number]): THREE.Group {
  const g = new THREE.Group();
  const coat = shiny(body, 50);
  const hair = matte(mane);
  const hoof = matte(0x5b4636);
  put(ellipsoid(0.75, 0.62, 1.45, coat, 14), 0, 0, 0, g);
  const neck = part(new THREE.CylinderGeometry(0.34, 0.48, 1.4, 10), coat);
  neck.rotation.x = 0.55;
  put(neck, 0, 0.75, 1.05, g);
  const head = softBox(0.55, 0.6, 1.15, 0.22, coat);
  head.rotation.x = 0.5;
  put(head, 0, 1.35, 1.6, g);
  const crest = part(new THREE.BoxGeometry(0.16, 0.35, 1.2), hair);
  crest.rotation.x = 0.55;
  put(crest, 0, 1.05, 0.85, g);
  const forelock = part(new THREE.BoxGeometry(0.18, 0.3, 0.3), hair);
  put(forelock, 0, 1.72, 1.55, g);
  for (const side of [-1, 1]) {
    put(part(new THREE.ConeGeometry(0.1, 0.28, 5), coat), side * 0.16, 1.78, 1.35, g);
    put(part(new THREE.SphereGeometry(0.06, 6, 4), matte(0x1d1a18)), side * 0.27, 1.5, 1.85, g);
  }
  // Legs mid-gallop: front pair reaching forward, back pair kicked back.
  const legs: [number, number, number][] = [
    [0.38, 0.9, -0.9],
    [-0.38, 0.9, 1.0],
    [0.38, -0.9, 1.3],
    [-0.38, -0.9, -1.2],
  ];
  for (const [x, z, swing] of legs) {
    const leg = new THREE.Group();
    put(part(new THREE.CylinderGeometry(0.13, 0.11, 1.2, 6), coat), 0, -0.6, 0, leg);
    put(part(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 6), hoof), 0, -1.22, 0, leg);
    leg.position.set(x, -0.35, z);
    leg.rotation.x = swing;
    g.add(leg);
  }
  const tail = part(new THREE.ConeGeometry(0.22, 1.2, 6), hair);
  tail.rotation.x = -2.4;
  put(tail, 0, 0.1, -1.6, g);
  put(softBox(1.25, 0.22, 0.9, 0.1, matte(saddle)), 0, 0.58, 0.05, g);
  // Saddle cloth hanging down each side.
  for (const side of [-1, 1]) {
    const cloth = part(new THREE.BoxGeometry(0.05, 0.5, 0.8), matte(saddle));
    put(cloth, side * 0.74, 0.25, 0.05, g);
  }
  return g;
}

export function addCarousel(
  scene: THREE.Scene,
  data: TrackData,
  carousel: Carousel,
): (time: number) => void {
  const center = mapToWorld(data, carousel.center);
  const radius = carousel.radius;
  const base = new THREE.Group();
  const spin = new THREE.Group();
  base.position.set(center.x, 0, center.z);
  base.add(spin);
  scene.add(base);
  const cream = matte(0xf6efe0);
  const sand = matte(0xe3d2ae);
  put(
    part(new THREE.CylinderGeometry(radius + 1.2, radius + 1.6, 0.9, 48), cream),
    0,
    0.45,
    0,
    base,
  );
  for (let k = 0; k < 3; k++) {
    put(
      part(new THREE.BoxGeometry(3.6, 0.3, 1.2), sand),
      0,
      0.15 + k * 0.3,
      radius + 2.2 - k * 0.6,
      base,
    );
  }
  const [canopyA, canopyB] = carousel.canopy;
  const [valanceA, valanceB] = carousel.valance;
  put(
    part(
      new THREE.CylinderGeometry(radius, radius, 0.8, 48),
      new THREE.MeshLambertMaterial({ map: stripeTexture(canopyA, '#ffffff', 24, true) }),
    ),
    0,
    1.3,
    0,
    spin,
  );
  put(
    part(new THREE.CylinderGeometry(radius - 0.2, radius - 0.2, 0.1, 48), matte(0xb98a52)),
    0,
    1.75,
    0,
    spin,
  );
  // The center column: striped, with a ring of little mirrors.
  const column = part(
    new THREE.CylinderGeometry(3.2, 3.6, 11, 16),
    new THREE.MeshPhongMaterial({
      map: stripeTexture('#ffd23f', '#3a7bff', 12, true),
      shininess: 80,
    }),
  );
  put(column, 0, 7.2, 0, spin);
  const mirror = new THREE.MeshPhongMaterial({
    color: 0xdde8f0,
    shininess: 120,
    specular: 0xffffff,
  });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const pane = part(new THREE.BoxGeometry(1.2, 1.6, 0.1), mirror);
    pane.rotation.y = a;
    put(pane, Math.sin(a) * 3.45, 9.6, Math.cos(a) * 3.45, spin);
  }
  // Canopy: striped cone, valance band, scallops, bulbs, finial and pennant.
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(radius + 1.4, ROOF_HEIGHT, VALANCE_SCALLOPS, 1, true),
    new THREE.MeshLambertMaterial({
      map: stripeTexture(canopyA, canopyB, VALANCE_SCALLOPS, true),
      side: THREE.DoubleSide,
    }),
  );
  roof.castShadow = true;
  put(roof, 0, CANOPY_HEIGHT + 0.7 + ROOF_HEIGHT / 2, 0, spin);
  put(
    part(
      new THREE.CylinderGeometry(radius + 1.4, radius + 1.4, 1.4, VALANCE_SCALLOPS, 1, true),
      new THREE.MeshLambertMaterial({
        map: stripeTexture(valanceA, valanceB, VALANCE_SCALLOPS, true),
        side: THREE.DoubleSide,
      }),
    ),
    0,
    CANOPY_HEIGHT,
    0,
    spin,
  );
  put(
    part(new THREE.CylinderGeometry(radius - 0.3, radius - 0.3, 0.4, 40), matte(0xfff7e0)),
    0,
    CANOPY_HEIGHT - 0.85,
    0,
    spin,
  );
  const bulb = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  const scallopA = new THREE.MeshLambertMaterial({ color: valanceB, side: THREE.DoubleSide });
  const scallopB = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  for (let k = 0; k < VALANCE_SCALLOPS; k++) {
    const a = (k / VALANCE_SCALLOPS) * Math.PI * 2;
    const scallop = new THREE.Mesh(
      new THREE.CircleGeometry(1.0, 12, 0, Math.PI),
      k % 2 ? scallopB : scallopA,
    );
    scallop.position.set(
      Math.sin(a) * (radius + 1.42),
      CANOPY_HEIGHT - 0.7,
      Math.cos(a) * (radius + 1.42),
    );
    scallop.rotation.set(Math.PI, a, 0);
    spin.add(scallop);
    put(
      new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), bulb),
      Math.sin(a + 0.13) * (radius + 1.5),
      CANOPY_HEIGHT + 0.8,
      Math.cos(a + 0.13) * (radius + 1.5),
      spin,
    );
  }
  const gold = shiny(0xd9b45a, 90);
  const top = CANOPY_HEIGHT + 0.7 + ROOF_HEIGHT;
  put(part(new THREE.SphereGeometry(0.8, 12, 10), gold), 0, top + 0.6, 0, spin);
  put(part(new THREE.CylinderGeometry(0.1, 0.1, 3, 6), gold), 0, top + 2.2, 0, spin);
  put(part(new THREE.BoxGeometry(0.05, 1.0, 1.6), matte(0x3a7bff)), 0, top + 3.1, 0.8, spin);

  // Horses in two rings.
  const riders: { horse: THREE.Group; phase: number }[] = [];
  const rings: [number, number, number][] = [
    [radius - OUTER_RING_INSET, carousel.horses.outer, 0],
    [radius - INNER_RING_INSET, carousel.horses.inner, INNER_RING_OFFSET],
  ];
  rings.forEach(([ring, count, offset], r) => {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + offset;
      const x = Math.sin(a) * ring;
      const z = Math.cos(a) * ring;
      put(
        part(new THREE.CylinderGeometry(0.14, 0.14, POLE_HEIGHT, 8), gold),
        x,
        1.8 + POLE_HEIGHT / 2,
        z,
        spin,
      );
      const rider = horse(HORSE_COLORS[(k + r * 2) % HORSE_COLORS.length]);
      rider.position.set(x, HORSE_HEIGHT, z);
      rider.rotation.y = a + Math.PI / 2;
      spin.add(rider);
      riders.push({ horse: rider, phase: k * 1.7 + ring });
    }
  });
  shadowed(spin);
  for (const rider of riders) fuse(rider.horse);
  fuse(
    spin,
    riders.map((rider) => rider.horse),
  );
  fuse(base, [spin]);
  const bob = carousel.horses.bob;
  return (time) => {
    spin.rotation.y = time * carousel.spin;
    for (const rider of riders) {
      rider.horse.position.y = HORSE_HEIGHT + Math.sin(time * BOB_RATE + rider.phase) * bob;
    }
  };
}
