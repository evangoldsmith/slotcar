# M1 notes: cars and garage

What M1 added, the decisions the spec didn't cover, and one open tuning question. There was no
handoff document for M1; the work follows the spec's Cars, Test track and Milestones sections.

## What's in

- **Car data.** `data/cars/*.json` holds the Civic Type R, M2 and 911, plus `demo-racer` (the
  original demo car, hidden from the garage, kept as the demo race's rival).
  `src/sim/carStats.ts` validates each file and maps its 1–10 stats to physics with the spec's
  formulas. The constants are in `src/sim/tuning.ts`.
- **Tail-out.** The spec says low-handling cars swing their tail further but gives no formula.
  The tail-out angle is scaled by `1 + 0.1 × (4 − handling)`, so the demo car (handling 4) is
  unchanged, the Civic is 0.5×, the M2 0.8× and the 911 1.1×.
- **Anchor.** The demo car's stats (5/4/4) give exactly the old M0 constants, so the pinned M0
  lap times are unchanged.
- **Models.** `src/render/carModels/` has a low-poly model per car: the Civic's hatch and big
  wing, the M2's short, wide coupe with flares, and the 911's sloping fastback with a ducktail.
  Each takes body, accent and race-number colors.
- **Garage.** Press G or the car button. It is a side panel on wide screens and a bottom sheet on
  tall ones, with a turntable preview. It shows the stat bars with mph notes, 12 body and 12
  accent colors, and a race number from 1 to 99. It has two buttons: Test track and Race.
- **Test drives.** The demo circuit with no rival, a bigger corner-load meter, a stat card with
  each car's best lap, and the deslot count.
- **Ghost.** `src/sim/ghost.ts` records each lap as the car's start state plus one throttle bit
  per 120 Hz step, and replays it through the same sim. Because the sim is deterministic, this
  includes any deslots. The ghost is your own best lap with the car (see Test drives below). It is translucent and casts no shadow.

## Decisions

- **Locked cars.** Coins and cups arrive in M5, so only the Civic can race for now. The M2 and
  911 show greyed out with a 🔒 and their unlock text, and can still be test-driven, as the spec
  asks. `isCarUnlocked` in `src/ui/garage.ts` is the single place to change.
- **Saving.** Paints and best laps are kept in memory for the visit; saving comes with M5's save
  data.
- **Audio.** Every car still uses the M0 motor sound. Per-car audio is left for M6.
- **Rounding in the spec table.** The M2's safe speed in a radius-10 corner computes to 58.5 mph;
  the spec lists 58. The test allows ±0.6 mph rather than changing the formula.
- **Closing the garage.** If you close it without changing car or paint, the session carries on
  where it was. Otherwise the session restarts with the new car. If you picked a locked car while
  in a race, it starts a test drive instead.
- **Garage panel scrolling.** The panel's outer box never scrolls; an inner box does. When the
  fixed outer panel scrolled over the WebGL canvas, Chromium stopped updating the canvas above it
  after the first car change. On a phone-sized screen, the turntable view went blank.

## Rebalance after the first playtest

The spec's first roster made the 911 the slowest car around a lap and hard to drive. The stats
were changed (`data/cars/*.json`); the formulas are unchanged:

| Car | Speed | Accel | Handling | Top speed | Safe speed, radius-10 corner |
| --- | --- | --- | --- | --- | --- |
| Civic Type R | 3 (was 4) | 4 (was 5) | 8 (was 9) | 117 mph | 62 mph |
| M2 | 6 | 6 | 7 (was 6) | 130 mph | 60 mph |
| 911 | 10 (was 9) | 9 (was 8) | 6 (was 3) | 148 mph | 58.5 mph |

The spec's roster table (in the Claude Doc) still has the old values and needs the same update.

Flying laps on the demo circuit, AI throttle logic at skill 0.97 (`tests/carFeel.test.ts` pins
them): 911 11.43 s, M2 11.66 s, Civic 11.82 s. The 911 is now fastest and the Civic slowest, and
the Civic is still the most forgiving: pushed 10% past the limit, it stays on while the 911
deslots; at 14% the 911 deslots far more often.

## Test drives

The Proving Ground and its workbench setting were dropped after the playtest. A test drive is
now the demo circuit with no rival: you race a ghost of your own best lap with that car. Right
after a car swap, until the new car sets a lap, the ghost is the previous car's best.
