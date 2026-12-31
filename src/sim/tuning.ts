// Every physics and AI constant in one place, with its unit and meaning.
// These values set the game's feel; tests/race.test.ts pins the lap times
// they produce, so a change here shows up in review.
//
// Units: distance in track units (a car is about 1.2 long), time in seconds,
// angles in radians.

import type { CarModelId } from './carStats';

/**
 * Size of the cars on the track next to their models, fraction. Small cars leave
 * room for four slots on the road. It changes how cars look and tumble, not how
 * fast they are.
 */
export const CAR_SCALE = 0.5;

/**
 * Overall speed of every car, everywhere, fraction. 1 is the speed from before
 * the cars shrank; 0.8 is 20% slower. It works like slow motion: speeds are
 * multiplied by it, and accelerations, grip and gravity by its square, so the
 * same corners need braking and the classes keep their gaps. Lap times, medal
 * times and rivals follow by themselves.
 */
export const PACE = 0.8;

// ---------- simulation clock ----------

/** Fixed simulation step, seconds (120 Hz). */
export const SIM_STEP = 1 / 120;

// ---------- hills ----------

/** Gravity along slopes and over crests (toy scale, tuned for feel), units/s². */
export const GRAVITY = 30 * PACE ** 2;
/** Smoothing of each lane's vertical curvature, ± samples. */
export const VERTICAL_CURVATURE_SMOOTHING_SAMPLES = 20;
/** Dips can raise grip to at most this multiple, fraction. */
export const MAX_DIP_GRIP = 1.5;
/** A car lifted off a crest is launched with this share of its speed upward, fraction. */
export const CREST_LAUNCH_UP_SHARE = 0.18;

// ---------- car stats (1 to 10) to physics ----------
// Each car's speed, acceleration and handling stats set its top speed,
// launch acceleration, grip and slide tolerance (see sim/carStats.ts).
// To make fast cars less fast, lower a PER_POINT value (the gap between a 1 and
// a 10); to slow every car, lower PACE above. Keep the three PER_POINT values in
// step, or one stat becomes the only one worth buying: `npm run balance` shows
// what each is worth.

/** Top speed = base + per point × speed stat, units/s. */
export const TOP_SPEED_BASE = 24.48 * PACE;
export const TOP_SPEED_PER_POINT = 0.99 * PACE;
/** Launch acceleration at full throttle from rest = base + per point × acceleration stat, units/s². Fades to 0 at top speed. */
export const LAUNCH_ACCELERATION_BASE = 12.24 * PACE ** 2;
export const LAUNCH_ACCELERATION_PER_POINT = 1.44 * PACE ** 2;
/** Grip (lateral acceleration held before sliding) = base + per point × handling stat, units/s². */
export const GRIP_BASE = 16.646 * PACE ** 2;
export const GRIP_PER_POINT = 0.3444 * PACE ** 2;
/** Slip limit (slip above which the car deslots) = base + per point × handling stat, slip units. */
export const SLIP_LIMIT_BASE = 0.21;
export const SLIP_LIMIT_PER_POINT = 0.021;
/** Tail-out scale = 1 + per point × (anchor − handling stat): low-handling cars swing out further, fraction. */
export const TAIL_OUT_SCALE_PER_POINT = 0.1;
/** Handling stat whose tail-out matches the demo (scale 1), stat points. */
export const TAIL_OUT_ANCHOR_HANDLING = 4;
/** Lowest and highest value a stat may take, stat points. */
export const STAT_MIN = 1;
export const STAT_MAX = 10;

// ---------- throttle and straight-line speed ----------

/** Motor braking when off throttle, constant part, units/s². */
export const LIFT_OFF_BRAKING = 1.8 * PACE ** 2;
/** Motor braking when off throttle, part that grows with speed, (units/s²) per (unit/s). */
export const LIFT_OFF_BRAKING_PER_SPEED = 0.45 * PACE;
/** Throttle rise rate while held, throttle fraction per second (full in 0.25 s). */
export const THROTTLE_RISE_RATE = 4;
/** Throttle fall rate when released, throttle fraction per second (zero in about 0.08 s). */
export const THROTTLE_FALL_RATE = 12;

// ---------- cornering and slip ----------

/** Slip gained per second for each 1.0 of corner load above the limit, slip/s. */
export const SLIP_GROWTH_RATE = 3 * PACE;
/** Slip lost per second once corner load is back at or under 1, slip/s. */
export const SLIP_HEAL_RATE = 2 * PACE;
/**
 * How strongly a slide levels out while the load is still over the limit, 1/s:
 * a steady corner holds a slide of growth × overload ÷ settle. 0 is off, so a
 * slide keeps growing until the driver lifts or the car flies off.
 */
export const SLIP_SETTLE_RATE = 8;
/** Speed a slide scrubs off, (units/s²) per slip unit. 0 is off: sliding costs no speed. */
export const SLIDE_DRAG = 20;
/** Tightest corner radius the grip model sees; sharper geometry is capped to this, units. */
export const MIN_CORNER_RADIUS = 5.2;
/** Curvature is averaged over this many samples either side of each point, samples. */
export const CURVATURE_SMOOTHING_SAMPLES = 20;

/**
 * How far ahead the HUD looks to warn that holding the throttle takes the car
 * off, seconds. Longer warns earlier, before the car starts to slide.
 */
export const FALL_WARNING_TIME = 0.6;

// ---------- visual tail-out (the car pivots on its front guide pin) ----------

/** Corner load at which the tail starts to swing out, load fraction. */
export const TAIL_OUT_START_LOAD = 0.6;
/** Extra load over which the load-driven swing reaches its maximum, load fraction. */
export const TAIL_OUT_LOAD_RANGE = 0.5;
/** Maximum tail angle caused by corner load alone, radians (times the car's tail-out scale). */
export const TAIL_OUT_MAX_FROM_LOAD = 0.176;
/** Extra tail angle per unit of slip, radians per slip unit (times the car's tail-out scale). */
export const TAIL_OUT_PER_SLIP = 0.45;
/** How fast the tail angle eases toward its target, 1/s. */
export const TAIL_OUT_EASE_RATE = 4.8;

// ---------- deslot, tumble and respawn ----------
// Sized for the small cars: a crash covers as many car lengths as it did at full size.

/** Share of speed kept along the heading at deslot, fraction. */
export const DESLOT_FORWARD_SHARE = 0.5;
/** Share of speed thrown outward from the corner at deslot, fraction. */
export const DESLOT_OUTWARD_SHARE = 0.27;
/** Upward launch speed at deslot, constant part, units/s. */
export const DESLOT_UP_SPEED = 1.8;
/** Upward launch speed at deslot per unit of speed, (units/s) per (unit/s). */
export const DESLOT_UP_PER_SPEED = 0.1;
/** Maximum roll-axis (x) spin at deslot, either way, rad/s. */
export const DESLOT_SPIN_X_MAX = 6;
/** Minimum yaw (y) spin at deslot, turning with the corner, rad/s. */
export const DESLOT_SPIN_Y_MIN = 4;
/** Random extra yaw spin at deslot, rad/s. */
export const DESLOT_SPIN_Y_RANGE = 6;
/** Maximum z-axis spin at deslot, either way, rad/s. */
export const DESLOT_SPIN_Z_MAX = 7;
/** Gravity while tumbling, units/s² (toy scale). */
export const TUMBLE_GRAVITY = 17;
/** Vertical velocity kept on a bounce (sign flips), fraction. */
export const BOUNCE_VERTICAL_RESTITUTION = 0.35;
/** Horizontal velocity kept on a bounce, fraction. */
export const BOUNCE_HORIZONTAL_KEEP = 0.75;
/** Spin kept on a bounce, fraction. */
export const BOUNCE_SPIN_KEEP = 0.7;
/** Landings faster than this bounce; slower contact is resting or sliding, units/s. */
export const TUMBLE_IMPACT_SPEED = 0.8;
/** The body counts as touching the floor within this gap, units. */
export const TUMBLE_CONTACT_GAP = 0.01;
/** Sliding friction on the floor: slows a sliding car by this much each second, units/s². */
export const TUMBLE_GROUND_FRICTION = 6;
/** Spin fades at this rate while touching the floor, 1/s (spin × e^(−rate·t)). */
export const TUMBLE_GROUND_SPIN_DRAG = 2.5;
/** Stiffness pulling a grounded car's roll and pitch onto its nearest flat side, 1/s². */
export const TUMBLE_SETTLE_STIFFNESS = 40;
/** Damping on that settling, so it rocks once or twice and stops, 1/s. */
export const TUMBLE_SETTLE_DAMPING = 7;
/** A tumbling car hitting a street circuit's barrier keeps this share of its outward speed, bouncing back in, fraction. */
export const BARRIER_BOUNCE_KEEP = 0.3;
/** Spin kept when a tumbling car hits a barrier, fraction. */
export const BARRIER_SPIN_KEEP = 0.5;
/** The barrier a tumbling car meets is found within this distance along the road of where it left the slot, units. */
export const BARRIER_SEARCH_DISTANCE = 60;
/** Time from deslot to being put back in the slot, seconds. */
export const RESPAWN_DELAY = 1.7;
/**
 * A flying car collides with the floor as a box around its body, relative to
 * its origin (the front guide pin, facing +z, body extending back along -z),
 * units. Width and height are each model's own; they are given before scaling.
 */
export const TUMBLE_BODY: Record<CarModelId, { halfWidth: number; height: number }> = {
  civic: { halfWidth: 0.71, height: 0.92 },
  miata: { halfWidth: 0.65, height: 0.76 },
  m3: { halfWidth: 0.75, height: 0.93 },
  skyline: { halfWidth: 0.74, height: 0.93 },
  '911': { halfWidth: 0.68, height: 0.85 },
  f40: { halfWidth: 0.7, height: 0.8 },
  ae86: { halfWidth: 0.61, height: 0.82 },
  mustang: { halfWidth: 0.67, height: 0.79 },
  supra: { halfWidth: 0.71, height: 0.81 },
  countach: { halfWidth: 0.72, height: 0.83 },
  bus: { halfWidth: 0.58, height: 1.08 },
  demo: { halfWidth: 0.7, height: 0.85 },
};
export const TUMBLE_BODY_FRONT = 0.32 * CAR_SCALE;
export const TUMBLE_BODY_REAR = -2.28 * CAR_SCALE;
/** The road's border reaches this far past each edge of the racing surface, on bridges too, units. */
export const ROAD_BORDER = 1;
/** The racing surface is drawn, and a tumbling car rests, this far above the road's height, units. */
export const ROAD_SURFACE_LIFT = 0.04;
/** Road raised at least this much by a bridge counts as its deck, units. */
export const DECK_MIN_BUMP = 0.3;
/** A tumbling car tips to match ground up to this steep, radians. */
export const TUMBLE_MAX_TILT = 0.5;
/** Height the marshal drops the car from when it is put back, units. */
export const RESPAWN_DROP_HEIGHT = 1.6;
/** How fast the drop-in finishes, drop fraction per second (0.25 s). */
export const RESPAWN_DROP_RATE = 4;
/** Height of the car's origin above the ground while in the slot, units. */
export const RIDE_HEIGHT = 0.05;
/** A slotted car is pitched by the road's slope measured this far ahead of and behind it, units. */
export const PITCH_HALF_SPAN = 0.8 * CAR_SCALE;

// ---------- rival AI ----------

/** How far ahead the expert rival imagines lifting off, seconds (long enough to brake for any corner). */
export const AI_EXPERT_LOOKAHEAD = 1.5 / PACE;
/** The rival's profile stays under this share of the speed that lifts a car off a crest, squared, fraction. */
export const AI_CREST_SHARE = 0.85;
/** Share of grip the rival's speed profile plans to use in corners, fraction. */
export const AI_CORNER_GRIP_SHARE = 0.92;
/** Backward braking passes over the lane when building the speed profile (2 covers the wrap). */
export const AI_PROFILE_BRAKING_PASSES = 2;
/** Floor on |curvature| when computing a safe speed, so straights don't divide by zero, 1/units. */
export const AI_MIN_CURVATURE = 1e-4;
/** Rival skill for the first lap: share of the speed profile it aims for, fraction. */
export const AI_START_SKILL = 0.89;
/** Lowest skill rolled at the end of each rival lap, fraction. */
export const AI_SKILL_MIN = 0.86;
/** Width of the skill roll range above AI_SKILL_MIN, fraction (so 0.86 to 0.92). */
export const AI_SKILL_RANGE = 0.06;

// ---------- rival personalities (see ai.ts) ----------

/** Steady rivals plan corners at this share of grip instead of AI_CORNER_GRIP_SHARE: slower, never off, fraction. */
export const AI_STEADY_GRIP_SHARE = 0.87;
/** Aggressive rivals plan corners at this share of grip: quicker everywhere, fraction. */
export const AI_AGGRESSIVE_GRIP_SHARE = 0.98;
/** Chance an aggressive rival pushes a given corner, fraction. */
export const AI_AGGRESSIVE_PUSH_CHANCE = 0.05;
/** Chance a balanced rival pushes a given corner: rare, so it only now and then comes off, fraction. Steady never pushes. */
export const AI_BALANCED_PUSH_CHANCE = 0.012;
/** A pushed corner is taken at the profile speed times 1 + this at least, fraction. */
export const AI_PUSH_MIN = 0.01;
/** ...plus up to this much more, rolled per corner: the top of the range can deslot, fraction. */
export const AI_PUSH_RANGE = 0.05;
/** Mistakes each easy quick-race rival makes per lap on average, on any track: it misses its braking point and overcooks a corner, mistakes per lap. */
export const AI_EASY_MISTAKES_PER_LAP = 0.055;
/** A mistaken corner is taken at this multiple of the full profile speed, whatever the rival's skill: usually a deslot, fraction. */
export const AI_MISTAKE_OVERSPEED = 1.3;
/** A lane sample is part of a corner (or its braking zone) when its profile speed is under this share of top speed, fraction. */
export const AI_CORNER_SPEED_SHARE = 0.97;

// ---------- cup catch-up (rival pace follows the gap; see ai.ts) ----------

/** No catch-up while the gap to the player is within this, s. */
export const CATCH_UP_DEAD_ZONE = 1.0;
/** Pace change per second of gap beyond the dead zone, fraction of the rival's skill per s. */
export const CATCH_UP_PER_SECOND = 0.04;
/** Most the rival slows when the player is far behind, fraction. */
export const CATCH_UP_MAX_SLOWER = 0.06;
/** Most the rival speeds up when the player is far ahead, fraction. */
export const CATCH_UP_MAX_FASTER = 0.04;
/**
 * Catch-up never lifts the rival's pace above this share of its speed profile
 * (the profile already keeps some grip spare), whatever CATCH_UP_MAX_FASTER
 * says: a rival sped up past its safe speed would fly off at every corner, fraction.
 */
export const CATCH_UP_SPEED_CAP = 1;
/** How fast the rival's pace eases toward its catch-up target, fraction per s. */
export const CATCH_UP_EASE = 0.05;

// ---------- race flow ----------

/** Red start lights shown before green. */
export const START_LIGHT_COUNT = 3;
/** Time between each red light coming on (the first comes on this long after the lights begin), s. */
export const START_LIGHT_INTERVAL = 0.8;
/** After the last red, green comes this long later at the earliest, s. */
export const START_HOLD_MIN = 0.4;
/** ...plus a random extra up to this long, so green can't be timed by rhythm, s. */
export const START_HOLD_RANGE = 1.0;
/** Added to the race time of a car whose throttle was pressed before green, s. */
export const JUMP_START_PENALTY = 1;
/** The gap to the rival is measured at this many evenly spaced points per lap. */
export const GAP_SPLITS_PER_LAP = 36;
/** After crossing the finish line, the player's car is driven home at this share of its AI speed profile, fraction. */
export const COOL_DOWN_SKILL = 0.8;

// ---------- car rating and classes ----------

/** Rating of a car with every stat at the minimum, rating points. */
export const RATING_FLOOR = 100;
/** Rating of a car with every stat at the maximum, rating points. */
export const RATING_CEILING = 999;
/** Medal times scaled for a class are rounded to this step, seconds. */
export const CLASS_MEDAL_STEP = 0.1;

// ---------- the show race (title backdrop and track pictures) ----------

/** Share of the profile speed a show car aims for when it is in its place in the pack, fraction. */
export const SHOW_SKILL = 0.88;
/** Extra share per unit a show car is behind its place (less when ahead), fraction. */
export const SHOW_SKILL_PER_UNIT = 0.012;
/** Lowest and highest share a show car may aim for: slow enough to be caught, and never off the track, fraction. */
export const SHOW_SKILL_MIN = 0.6;
export const SHOW_SKILL_MAX = 0.95;
/** Each lane's place in the pack, units ahead of its middle, so the cars never sit in a row. */
export const SHOW_PACK_PLACES = [1.2, -1.6, 2.4, -2] as const;
/** The show race has already run this long when it is first seen, seconds. */
export const SHOW_HEAD_START = 9;
