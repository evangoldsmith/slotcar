// Theme Park's roller coaster along the north side: a closed loop of red
// rails on wooden ties and white supports, rolling over a few hills and
// lifted well clear wherever it swoops out over the race track. Supports
// never stand on the road. A three-car train runs round it, slower uphill
// and faster down.

import * as THREE from 'three';
import { chunked } from '../chunks';
import { parsePath } from '../../sim/path';
import type { FairgroundScenery } from '../../sim/themes/fairgroundData';
import type { Track } from '../../sim/track';
import { mapToWorld, type TrackData } from '../../sim/trackData';
import { createColorBatch } from '../scenery/colorBatch';
import { fuse, matte, part, put, shadowed, shiny, softBox } from '../softShapes';

/** The rails stand this far either side of the middle of the track, units. */
const RAIL_OFFSET = 0.55;
const RAIL_RADIUS = 0.16;
/** Points along the loop for the rails, and a tie or support every so many. */
const LOOP_SAMPLES = 600;
const TIE_EVERY = 5;
const SUPPORT_EVERY = 15;
/** Supports keep this far past the race track's edge, units. */
const SUPPORT_ROAD_GAP = 1.8;
/** The coaster starts lifting this far past the road's edge, over this distance, units. */
const LIFT_REACH = 16;
const LIFT_RAMP = 13;
/** Directly above the road it never drops below the minimum height minus this, units. */
const OVER_ROAD_REACH = 4;
const OVER_ROAD_MARGIN = 0.5;
/** Height smoothing: passes, half-window in points, and how much each point keeps of itself. */
const SMOOTH_PASSES = 4;
const SMOOTH_REACH = 6;
const SMOOTH_KEEP = 0.4;
/** Hills: two big and three small along the loop. */
const BIG_HILLS = 2;
const SMALL_HILLS = 3;
const BIG_HILL_PHASE = 0.6;
/** The train slows by this share of the loop per second for each unit of climb per unit run. */
const CLIMB_SLOWING = 0.03;
/** Gap between train cars, as a share of the loop. */
const CAR_GAP = 0.012;
const TRAIN_COLORS = [0x3a7bff, 0xffd23f, 0x3a7bff, 0xffd23f];
const RIDER_COLORS = [0xf2c9a0, 0x8a5a33, 0xd9a066, 0xe7b67f];

type Coaster = NonNullable<FairgroundScenery['coaster']>;

const smoothstep = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

export function addCoaster(
  scene: THREE.Scene,
  track: Track,
  data: TrackData,
  coaster: Coaster,
): (time: number) => void {
  const halfWidth = track.definition.width / 2;
  const plan = parsePath(coaster.path).map((p) => mapToWorld(data, p));
  const n = plan.length;
  const roadDistance = (x: number, z: number) => {
    let best = Infinity;
    for (const p of track.centerline) best = Math.min(best, Math.hypot(p.x - x, p.z - z));
    return best;
  };
  const distance = plan.map((p) => roadDistance(p.x, p.z));
  const { base, big, small } = coaster.hills;
  let heights = plan.map((_, i) => {
    const u = i / n;
    return (
      base +
      big * Math.max(0, Math.sin(u * Math.PI * 2 * BIG_HILLS + BIG_HILL_PHASE)) ** 2 +
      small * Math.max(0, Math.sin(u * Math.PI * 2 * SMALL_HILLS))
    );
  });
  const minimum = coaster.minHeightOverTrack;
  heights = heights.map((h, i) =>
    Math.max(h, minimum * smoothstep((halfWidth + LIFT_REACH - distance[i]) / LIFT_RAMP)),
  );
  for (let pass = 0; pass < SMOOTH_PASSES; pass++) {
    heights = heights.map((h, i) => {
      let sum = 0;
      for (let d = -SMOOTH_REACH; d <= SMOOTH_REACH; d++) sum += heights[(i + d + n) % n];
      const smoothed = h * SMOOTH_KEEP + (sum / (2 * SMOOTH_REACH + 1)) * (1 - SMOOTH_KEEP);
      const floor = distance[i] < halfWidth + OVER_ROAD_REACH ? minimum - OVER_ROAD_MARGIN : 0;
      return Math.max(smoothed, floor);
    });
  }
  const curve = new THREE.CatmullRomCurve3(
    plan.map((p, i) => new THREE.Vector3(p.x, heights[i], p.z)),
    true,
    'catmullrom',
    0.4,
  );
  const points = curve.getSpacedPoints(LOOP_SAMPLES);
  const tangents = points.map((_, i) => curve.getTangentAt(i / LOOP_SAMPLES));
  const rails = shiny(coaster.rails, 70);
  for (const side of [-RAIL_OFFSET, RAIL_OFFSET]) {
    const rail = points.map((p, i) => {
      const t = tangents[i];
      return p.clone().add(new THREE.Vector3(-t.z, 0, t.x).normalize().multiplyScalar(side));
    });
    rail.pop();
    const tube = part(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(rail, true),
        LOOP_SAMPLES,
        RAIL_RADIUS,
        6,
        true,
      ),
      rails,
    );
    scene.add(tube);
  }
  // Ties, a spine under the rails, and supports with footings and braces.
  const batch = createColorBatch();
  const support = new THREE.Color(coaster.supports);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const forward = new THREE.Vector3(0, 0, 1);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const post = new THREE.CylinderGeometry(0.16, 0.22, 1, 6);
  for (let i = 0; i < LOOP_SAMPLES; i += TIE_EVERY) {
    const p = points[i];
    const t = tangents[i];
    quaternion.setFromUnitVectors(forward, t);
    matrix.compose(new THREE.Vector3(p.x, p.y - 0.12, p.z), quaternion, scale.set(1.5, 0.14, 0.3));
    batch.add(unitBox, 0x5b4636, matrix);
    matrix.compose(new THREE.Vector3(p.x, p.y - 0.3, p.z), quaternion, scale.set(0.3, 0.3, 1.6));
    batch.add(unitBox, support, matrix);
  }
  for (let i = 0; i < LOOP_SAMPLES; i += SUPPORT_EVERY) {
    const p = points[i];
    if (p.y < 0.8 || roadDistance(p.x, p.z) < halfWidth + SUPPORT_ROAD_GAP) continue;
    const height = p.y - 0.4;
    matrix.compose(
      new THREE.Vector3(p.x, height / 2, p.z),
      quaternion.identity(),
      scale.set(1, height, 1),
    );
    batch.add(post, support, matrix);
    batch.box(0.8, 0.3, 0.8, 0xbfb6a6, p.x, 0.15, p.z);
    if (height > 5) {
      const t = tangents[i];
      const turn = Math.atan2(t.x, t.z);
      batch.box(1.6, 0.18, 0.18, support, p.x, height * 0.55, p.z, turn + Math.PI / 2);
    }
  }
  unitBox.dispose();
  post.dispose();
  const frame = batch.build();
  if (frame) scene.add(chunked(frame, 30));

  const cars: THREE.Group[] = [];
  for (let k = 0; k < coaster.trainCars; k++) {
    const car = new THREE.Group();
    const paint = shiny(TRAIN_COLORS[k % TRAIN_COLORS.length], 70);
    put(softBox(1.5, 0.8, 2.0, 0.3, paint), 0, 0.55, 0, car);
    put(part(new THREE.BoxGeometry(1.3, 0.3, 0.2), matte(0xffffff)), 0, 0.85, 0.95, car);
    for (const side of [-0.35, 0.35]) {
      const tint = RIDER_COLORS[(k * 2 + (side > 0 ? 1 : 0)) % RIDER_COLORS.length];
      put(part(new THREE.SphereGeometry(0.3, 8, 6), matte(tint)), side, 1.15, 0, car);
      // Arms up for the drop.
      const arm = part(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 4), matte(tint));
      arm.rotation.z = side * 0.4;
      put(arm, side * 1.6, 1.6, 0.1, car);
    }
    fuse(shadowed(car));
    scene.add(car);
    cars.push(car);
  }
  let progress = 0;
  let last = 0;
  const target = new THREE.Vector3();
  const place = () => {
    cars.forEach((car, k) => {
      const t = (((progress - k * CAR_GAP) % 1) + 1) % 1;
      const p = curve.getPointAt(t);
      car.position.copy(p);
      car.lookAt(target.copy(p).add(curve.getTangentAt(t)));
    });
  };
  place();
  return (time) => {
    const dt = Math.min(0.1, Math.max(0, time - last));
    last = time;
    const climb = curve.getTangentAt(progress).y;
    progress = (progress + dt * (coaster.speed - climb * CLIMB_SLOWING)) % 1;
    place();
  };
}
