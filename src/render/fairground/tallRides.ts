// Theme Park's two tall rides. The Ferris wheel turns slowly on its
// A-frame, with lit rims and colored gondolas that hang level. The drop
// tower's ring of seats climbs slowly, hangs at the top, then drops and
// settles with a little bounce.

import * as THREE from 'three';
import type { FairgroundScenery } from '../../sim/themes/fairgroundData';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import { fuse, matte, part, put, shadowed, shiny, softBox, stripeTexture } from '../softShapes';

/** The wheel's two rims stand this far either side of its middle, units. */
const RIM_OFFSET = 1.0;
const SPOKES = 12;
const RIM_BULBS = 36;
/** The A-frame's legs spread this far from the hub along the wheel's plane, units. */
const LEG_SPREAD = 6.5;
const GONDOLA_COLORS = [0xff5a4e, 0xffd23f, 0x4f9a5a, 0xf08c3a, 0x9b6bff, 0x2ec4b6];
const SEAT_COLORS = [
  0xff5a4e, 0x3a7bff, 0x4f9a5a, 0x9b6bff, 0xf08c3a, 0x2ec4b6, 0xffd23f, 0xe63946,
];
/** Drop tower: the seats ride from this height to this far below the top, units. */
const SEATS_BOTTOM = 2.2;
const SEATS_TOP_GAP = 2.5;
/** Shares of the ride's cycle: wait, climb, hang, drop; the rest settles. */
const CYCLE_WAIT = 2 / 14;
const CYCLE_CLIMB = 6 / 14;
const CYCLE_HANG = 2 / 14;
const CYCLE_DROP = 1.2 / 14;
/** The settle's bounce: height, units, frequency, radians per second, and damping per second. */
const BOUNCE_HEIGHT = 0.6;
const BOUNCE_RATE = 6;
const BOUNCE_DAMPING = 2;

type Wheel = NonNullable<FairgroundScenery['ferrisWheel']>;
type Tower = NonNullable<FairgroundScenery['dropTower']>;

const smoothstep = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

export function addFerrisWheel(
  scene: THREE.Scene,
  data: TrackData,
  wheelData: Wheel,
): (time: number) => void {
  const center = mapToWorld(data, wheelData.center);
  const radius = wheelData.radius;
  const hub = wheelData.hubHeight;
  const group = new THREE.Group();
  group.position.set(center.x, 0, center.z);
  scene.add(group);
  const steel = shiny(0xf6efe0, 60);
  const rimMaterial = shiny(wheelData.rim, 60);
  // The wheel turns in the map's vertical plane (its axle along x).
  const legLength = Math.hypot(hub, LEG_SPREAD);
  for (const sx of [-1.4, 1.4]) {
    for (const sz of [-1, 1]) {
      const leg = part(new THREE.CylinderGeometry(0.35, 0.45, legLength, 8), steel);
      leg.position.set(sx, hub / 2, (sz * LEG_SPREAD) / 2);
      leg.rotation.x = -sz * Math.atan2(LEG_SPREAD, hub);
      group.add(leg);
    }
  }
  // Cross braces between the legs on each side.
  for (const sx of [-1.4, 1.4]) {
    put(
      part(new THREE.BoxGeometry(0.25, 0.25, LEG_SPREAD * 0.55), steel),
      sx,
      hub * 0.45,
      0,
      group,
    );
  }
  put(part(new THREE.BoxGeometry(5, 0.6, 15), matte(0xe3d2ae)), 0, 0.3, 0, group);
  // Boarding platform and its little ticket booth.
  put(part(new THREE.BoxGeometry(4, 1.0, 3), matte(0xf6efe0)), 0, 0.5, 0, group);
  put(softBox(1.6, 2.4, 1.6, 0.2, matte(wheelData.rim)), 0, 1.8, 5.5, group);
  const axle = part(new THREE.CylinderGeometry(0.6, 0.6, 3.6, 12), steel);
  axle.rotation.z = Math.PI / 2;
  put(axle, 0, hub, 0, group);

  const wheel = new THREE.Group();
  wheel.position.set(0, hub, 0);
  group.add(wheel);
  for (const side of [-1, 1]) {
    const rim = part(new THREE.TorusGeometry(radius, 0.28, 8, 64), rimMaterial);
    rim.rotation.y = Math.PI / 2;
    put(rim, side * RIM_OFFSET, 0, 0, wheel);
    const inner = part(new THREE.TorusGeometry(radius * 0.55, 0.15, 6, 40), steel);
    inner.rotation.y = Math.PI / 2;
    put(inner, side * RIM_OFFSET, 0, 0, wheel);
    for (let k = 0; k < SPOKES; k++) {
      const a = (k / SPOKES) * Math.PI * 2;
      const spoke = part(new THREE.CylinderGeometry(0.1, 0.1, radius, 5), steel);
      spoke.position.set(side * RIM_OFFSET, (Math.cos(a) * radius) / 2, (Math.sin(a) * radius) / 2);
      spoke.rotation.x = a;
      wheel.add(spoke);
    }
  }
  const bulb = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  const bulbGeometry = new THREE.SphereGeometry(0.16, 5, 4);
  for (let k = 0; k < RIM_BULBS; k++) {
    const a = (k / RIM_BULBS) * Math.PI * 2;
    for (const side of [-1, 1]) {
      put(
        new THREE.Mesh(bulbGeometry, bulb),
        side * RIM_OFFSET,
        Math.cos(a) * (radius + 0.35),
        Math.sin(a) * (radius + 0.35),
        wheel,
      );
    }
  }
  const gondolas: THREE.Group[] = [];
  const white = matte(0xffffff);
  for (let k = 0; k < wheelData.gondolas; k++) {
    const a = (k / wheelData.gondolas) * Math.PI * 2;
    const hang = new THREE.Group();
    hang.position.set(0, Math.cos(a) * radius, Math.sin(a) * radius);
    wheel.add(hang);
    const cab = new THREE.Group();
    hang.add(cab);
    put(part(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 4), steel), 0, -0.7, 0, cab);
    put(
      softBox(1.7, 1.3, 1.5, 0.3, shiny(GONDOLA_COLORS[k % GONDOLA_COLORS.length], 60)),
      0,
      -1.9,
      0,
      cab,
    );
    put(softBox(1.9, 0.25, 1.7, 0.1, white), 0, -1.1, 0, cab);
    gondolas.push(cab);
  }
  // Caps on the ends of the hub.
  for (const side of [-1, 1]) {
    const cap = part(new THREE.CylinderGeometry(1.0, 1.0, 0.3, 12), rimMaterial);
    cap.rotation.z = Math.PI / 2;
    put(cap, side * (RIM_OFFSET + 0.3), 0, 0, wheel);
  }
  shadowed(group);
  for (const cab of gondolas) fuse(cab);
  fuse(wheel, gondolas);
  fuse(group, [wheel]);
  return (time) => {
    wheel.rotation.x = time * wheelData.spin;
    for (const cab of gondolas) cab.rotation.x = -wheel.rotation.x;
  };
}

export function addDropTower(
  scene: THREE.Scene,
  data: TrackData,
  tower: Tower,
): (time: number) => void {
  const center = mapToWorld(data, tower.center);
  const height = tower.height;
  const group = new THREE.Group();
  group.position.set(center.x, 0, center.z);
  scene.add(group);
  put(part(new THREE.CylinderGeometry(6.2, 6.6, 0.6, 40), matte(0xe3d2ae)), 0, 0.3, 0, group);
  put(part(new THREE.CylinderGeometry(4.8, 4.8, 0.3, 40), matte(0x3a3f4b)), 0, 0.7, 0, group);
  const stripes = stripeTexture('#ff5a4e', '#ffffff', 14, false);
  stripes.wrapS = THREE.RepeatWrapping;
  stripes.wrapT = THREE.RepeatWrapping;
  stripes.repeat.set(1, 3);
  put(
    part(
      new THREE.CylinderGeometry(1.25, 1.5, height, 16),
      new THREE.MeshPhongMaterial({ map: stripes, shininess: 50 }),
    ),
    0,
    height / 2,
    0,
    group,
  );
  // Guide rails up the tower.
  const rail = shiny(0xc9ced6, 80);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    put(
      part(new THREE.BoxGeometry(0.25, height - 1, 0.25), rail),
      Math.cos(a) * 1.55,
      height / 2,
      Math.sin(a) * 1.55,
      group,
    );
  }
  put(
    part(new THREE.CylinderGeometry(2.4, 1.6, 2.2, 16), shiny(0xffd23f, 60)),
    0,
    height + 1.1,
    0,
    group,
  );
  put(part(new THREE.ConeGeometry(2.6, 2.6, 16), shiny(0x3a7bff, 60)), 0, height + 3.5, 0, group);
  put(
    part(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 4), matte(0x5b4636)),
    0,
    height + 5.8,
    0,
    group,
  );
  put(part(new THREE.BoxGeometry(0.05, 1.0, 1.6), matte(0xff5a4e)), 0, height + 6.4, 0.8, group);
  const bulb = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    put(
      new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), bulb),
      Math.cos(a) * 2.45,
      height + 2.1,
      Math.sin(a) * 2.45,
      group,
    );
  }
  const ring = new THREE.Group();
  group.add(ring);
  const collar = part(new THREE.TorusGeometry(2.3, 0.45, 8, 32), shiny(0xffd23f, 60));
  collar.rotation.x = Math.PI / 2;
  ring.add(collar);
  const bar = shiny(0x2b2f3a, 70);
  for (let k = 0; k < tower.seats; k++) {
    const a = (k / tower.seats) * Math.PI * 2;
    const seat = new THREE.Group();
    const paint = shiny(SEAT_COLORS[k % SEAT_COLORS.length], 60);
    put(softBox(0.75, 0.22, 0.6, 0.08, paint), 0, -0.35, 0.18, seat);
    put(softBox(0.75, 0.9, 0.18, 0.08, paint), 0, 0.05, -0.12, seat);
    const harness = part(new THREE.TorusGeometry(0.28, 0.05, 6, 12, Math.PI), bar);
    harness.rotation.set(0, Math.PI / 2, Math.PI / 2);
    put(harness, 0, 0.2, 0.18, seat);
    // Dangling legs of the rider.
    for (const side of [-0.15, 0.15]) {
      put(
        part(new THREE.CylinderGeometry(0.08, 0.08, 0.7, 5), matte(0x3a3f4b)),
        side,
        -0.75,
        0.42,
        seat,
      );
    }
    seat.position.set(Math.cos(a) * 2.75, -0.2, Math.sin(a) * 2.75);
    seat.rotation.y = -a + Math.PI / 2;
    ring.add(seat);
  }
  shadowed(group);
  fuse(ring);
  fuse(group, [ring]);
  const low = SEATS_BOTTOM;
  const high = height - SEATS_TOP_GAP;
  const climbEnd = CYCLE_WAIT + CYCLE_CLIMB;
  const hangEnd = climbEnd + CYCLE_HANG;
  const dropEnd = hangEnd + CYCLE_DROP;
  const place = (time: number) => {
    const phase = (time / tower.cycleSeconds) % 1;
    let y: number;
    if (phase < CYCLE_WAIT) y = low;
    else if (phase < climbEnd)
      y = low + (high - low) * smoothstep((phase - CYCLE_WAIT) / CYCLE_CLIMB);
    else if (phase < hangEnd) y = high;
    else if (phase < dropEnd) {
      const fall = (phase - hangEnd) / CYCLE_DROP;
      y = high - (high - low) * fall * fall;
    } else {
      const since = (phase - dropEnd) * tower.cycleSeconds;
      y =
        low +
        Math.max(
          0,
          Math.sin(since * BOUNCE_RATE) * BOUNCE_HEIGHT * Math.exp(-since * BOUNCE_DAMPING),
        );
    }
    ring.position.y = y;
  };
  place(0);
  return place;
}
