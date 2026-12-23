// The sofa against the north wall, facing into the room: wooden legs, a
// base, three seat cushions, three back cushions leaning back, a back rail,
// rolled arms and two throw pillows. An orange tabby sleeps curled up on
// the left cushion.

import * as THREE from 'three';
import { cloth, fur, wood } from '../textures/interior';
import type { LivingRoomScenery } from '../../sim/themes/livingRoomData';
import type { TrackData } from '../../sim/trackData';
import { worldRect } from './roomPlan';
import { fuse, ellipsoid, matte, part, put, shadowed, softBox } from '../softShapes';

const ARM_WIDTH = 5.2;
const LEG_HEIGHT = 1.6;
const BASE_HEIGHT = 4.6;
const SEAT_CUSHIONS = 3;
/** Back cushions lean back by this much, radians. */
const BACK_LEAN = 0.14;
/** The cat is built about a unit high, then scaled to suit the toy-scale sofa. */
const CAT_SCALE = 2.0;

type Sofa = NonNullable<LivingRoomScenery['sofa']>;
type Cat = NonNullable<Sofa['cat']>;

export function addSofa(scene: THREE.Scene, data: TrackData, sofa: Sofa, floorY: number): void {
  const area = worldRect(data, sofa.rect);
  const length = area.width;
  const depth = area.depth;
  const group = new THREE.Group();
  const fabric = cloth(sofa.fabric);
  const cushion = cloth(sofa.cushions);
  const legs = wood(0x5b4636, 40);
  const seatTop = LEG_HEIGHT + BASE_HEIGHT;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = part(new THREE.CylinderGeometry(0.45, 0.3, LEG_HEIGHT, 8), legs);
      put(leg, sx * (length / 2 - 1.6), LEG_HEIGHT / 2, sz * (depth / 2 - 1.4), group);
    }
  }
  put(softBox(length, BASE_HEIGHT, depth, 0.8, fabric), 0, LEG_HEIGHT + BASE_HEIGHT / 2, 0, group);
  const segment = (length - 2 * ARM_WIDTH) / SEAT_CUSHIONS;
  for (let k = 0; k < SEAT_CUSHIONS; k++) {
    const x = -length / 2 + ARM_WIDTH + segment * (k + 0.5);
    put(softBox(segment - 0.3, 2.8, depth - 4.6, 1.1, cushion), x, seatTop + 1.3, 1.9, group);
    const back = softBox(segment - 0.5, 8.4, 3.4, 1.4, cushion);
    back.rotation.x = -BACK_LEAN;
    put(back, x, LEG_HEIGHT + 11.2, -depth / 2 + 4.2, group);
  }
  put(
    softBox(length - 2 * ARM_WIDTH + 0.4, 11, 2.6, 1.0, fabric),
    0,
    seatTop + 5.2,
    -depth / 2 + 1.3,
    group,
  );
  for (const side of [-1, 1]) {
    const x = side * (length / 2 - ARM_WIDTH / 2);
    put(softBox(ARM_WIDTH, 7.6, depth, 1.6, fabric), x, seatTop + 2.4, 0, group);
    const roll = part(
      new THREE.CylinderGeometry(ARM_WIDTH / 2 + 0.3, ARM_WIDTH / 2 + 0.3, depth, 18),
      fabric,
    );
    roll.rotation.x = Math.PI / 2;
    put(roll, x, seatTop + 6.4, 0, group);
  }
  const [leftColor, rightColor] = sofa.pillows;
  const left = softBox(5.4, 5.4, 1.8, 0.9, cloth(leftColor));
  left.rotation.set(-0.25, 0.25, 0.12);
  put(left, -length / 2 + ARM_WIDTH + 3.6, LEG_HEIGHT + 9.8, -depth / 2 + 6.4, group);
  const right = softBox(5.0, 5.0, 1.7, 0.85, cloth(rightColor));
  right.rotation.set(-0.25, -0.3, -0.1);
  put(right, length / 2 - ARM_WIDTH - 3.6, LEG_HEIGHT + 9.6, -depth / 2 + 6.4, group);

  if (sofa.cat) {
    const cat = sleepingCat(sofa.cat);
    cat.position.set(-length / 2 + ARM_WIDTH + segment * 0.5, seatTop + 2.55, 1.4);
    cat.rotation.y = -0.9;
    cat.scale.setScalar(CAT_SCALE);
    group.add(cat);
  }
  group.position.set(area.x, floorY, area.z);
  scene.add(fuse(group));
}

/** A cat curled into a ball, asleep, facing +x. */
function sleepingCat(colors: Cat): THREE.Group {
  const cat = new THREE.Group();
  const coat = fur(colors.fur);
  const stripe = fur(colors.stripes);
  const cream = matte(0xfbe3c2);
  const pink = matte(0xf5b8b0);
  put(ellipsoid(2.1, 1.05, 1.6, coat, 20), 0, 1.0, 0, cat);
  // Tabby stripes arching over the back.
  for (const [x, tilt] of [
    [-1.2, 0.2],
    [-0.55, 0.08],
    [0.1, -0.04],
    [0.7, -0.14],
  ]) {
    const band = part(new THREE.TorusGeometry(1, 0.1, 6, 18, Math.PI), stripe);
    band.scale.set(1.02, 1.03, 1.58);
    band.rotation.set(0, Math.PI / 2, tilt);
    put(band, x, 1.0, 0, cat);
  }
  // Head tucked in, resting on the paws.
  const head = new THREE.Group();
  put(ellipsoid(0.9, 0.78, 0.85, coat), 0, 0, 0, head);
  put(ellipsoid(0.38, 0.28, 0.42, cream), 0.7, -0.18, 0.05, head);
  put(part(new THREE.SphereGeometry(0.1, 8, 6), matte(0xe88a9a)), 1.06, -0.08, 0.06, head);
  for (const side of [-1, 1]) {
    const ear = part(new THREE.ConeGeometry(0.34, 0.6, 4), coat);
    ear.rotation.set(side * 0.35, 0, -0.3);
    put(ear, -0.05, 0.75, side * 0.45, head);
    const inner = part(new THREE.ConeGeometry(0.18, 0.34, 4), pink);
    inner.rotation.set(side * 0.35, 0, -0.3);
    put(inner, 0.03, 0.72, side * 0.43, head);
    // Closed eyes: a little dark curve.
    const eye = part(new THREE.TorusGeometry(0.13, 0.03, 4, 8, Math.PI), matte(0x3a2a20));
    eye.rotation.set(0, Math.PI / 2 + side * 0.25, Math.PI);
    put(eye, 0.72, 0.2, side * 0.3, head);
    // Whiskers.
    for (const lift of [-0.05, 0.05]) {
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 3), cream);
      whisker.rotation.set(Math.PI / 2 - side * 0.3, 0, lift * 4);
      put(whisker, 0.85, -0.15 + lift, side * 0.45, head);
    }
  }
  head.rotation.y = 0.3;
  put(head, 1.75, 1.05, 0.75, cat);
  for (const z of [0.85, 1.35]) put(ellipsoid(0.38, 0.2, 0.3, cream, 10), 2.1, 0.32, z, cat);
  // The tail wraps round the front, with a darker tip.
  const tail = part(new THREE.TorusGeometry(1.75, 0.26, 8, 24, Math.PI * 1.05), coat);
  tail.rotation.set(Math.PI / 2, 0, 0.55);
  tail.scale.set(1.15, 1.0, 1);
  put(tail, 0.2, 0.42, 0.15, cat);
  put(part(new THREE.SphereGeometry(0.3, 10, 8), stripe), 2.0, 0.42, 1.45, cat);
  return shadowed(cat);
}
