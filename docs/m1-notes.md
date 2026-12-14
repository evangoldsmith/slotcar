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
- **Proving Ground.** `src/sim/tracks/provingGround.ts`, about 147 units: a sweeper (r ≈ 11), a
  hairpin (r ≈ 6.8) and an S-bend. It has a workbench setting: a wooden table, desk lamp, ruler,
  pencil, tools, mug and a car box. There's no AI. It has a bigger corner-load meter, a stat card
  with each car's best lap, and the deslot count.
- **Ghost.** `src/sim/ghost.ts` records each lap as the car's start state plus one throttle bit
  per 120 Hz step, and replays it through the same sim. Because the sim is deterministic, this
  includes any deslots. The ghost is the previous car's best lap, or your own best if you
  haven't swapped cars yet. It is translucent and casts no shadow.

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

## How the cars compare

Lap times with the AI throttle logic driving the player car, all three at the same skill (the
fraction of each car's own cornering limit it aims for). These are flying laps, in seconds.

| Track | Skill | Civic | M2 | 911 |
| --- | --- | --- | --- | --- |
| Proving Ground | 0.97 | 8.22 | 8.54 | 9.17 |
| Proving Ground | 1.00 | 8.02 | 8.36 | 8.92 |
| Demo circuit | 0.97 | 11.46 | 11.86 | 12.30 |
| Demo circuit | 1.00 | 11.24 | 11.62 | 12.04 |

- **Spread.** The cars are about 11% apart on the Proving Ground: Civic to 911 is about 0.9 s.
- **Forgiveness.** At skill 1.06, pushing 6% past the limit, the Civic stays on and the 911
  deslots at least 3 times in three laps.
- **Tests.** `tests/provingGround.test.ts` pins these lap times and checks the spread and
  forgiveness.
- **Browser check.** Each car was also driven in headless Chromium with a speed-capped throttle.
  Laps, best laps per car and the ghost of the previous car all worked.

## Open question: the 911 isn't the fastest car

The spec says "the 911 is fastest but punishes mistakes". With the spec's formulas and today's
tracks, it is the slowest car around a lap at the same skill.

- **Why.** Grip sets corner speed, and both tracks are mostly corners. The 911 is quicker on the
  straights, but those are too short to win back what it loses in the turns.
- **Longer straights.** The race tracks planned for M3–M4 are longer (about 260 units). Longer
  straights would help the 911, but probably not enough on their own.
- **Not retuned.** Tuning values are on the do-not-change-without-asking list, so they are left
  as the spec gives them.

Options for later:

1. Weight speed more, or handling less, in the formulas.
2. Give the M2 and 911 more top speed.
3. Accept the result: the Civic is easiest to drive fast, and the 911 rewards risk only on tracks
   built around long straights.
