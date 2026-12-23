# M5 notes: modes and progression (without cups)

What M5 added so far. Cups and rival ladders are on hold until their design is settled; everything
else in the M5 milestone is in. These notes stay here until the branch has a PR.

## What's in

- **Save data** (`src/save/`): one versioned JSON object in localStorage under `flatout.save`
  holding coins, owned cars, opened tracks, time-trial medals and best laps per track, and each
  car's paint. `migrations.ts` upgrades older versions (none yet). Reading is forgiving: a bad
  field falls back to its default, and an unreadable save starts fresh. Settings → Reset clears it
  along with the settings, because both use the `flatout.` prefix.
- **Progress rules** (`src/progress/`, numbers in `data/progression.json`): race coins, medal
  coins, track unlocks and car prices. `progress.ts` applies them to the save and writes it after
  every change.
- **Quick race**: new Laps (3 / 5 / 10) and Lane (1 / 2) rows. Locked tracks and cars are greyed
  out with what opens them. One-player races pay coins, shown on the results card with any track
  they open. Two-player races pay nothing.
- **Time trial** (new on the title menu): pick an open track and an owned car, then drive
  open-ended laps alone on one slot down the middle of the road. The menu and intro card show the
  medal times. The HUD shows the next medal to aim for. Each medal pays once per track, with a
  toast. Your best lap is saved; the ghost of it lasts for the visit only. Esc or the home button
  leaves.
- **Garage**: a coin badge, and a Buy button on cars you don't own ("Need N coins more" until you
  can afford it). Paints are now kept in the save.

## Economy (`data/progression.json`)

| What | Normal | Easy (×0.6) | Hard (×1.5) |
| --- | --- | --- | --- |
| Win | 400 | 240 | 600 |
| Loss | 150 | 90 | 225 |
| Each clean lap | 50 | 30 | 75 |

Amounts are rounded to tens. Medals pay bronze 100, silver 200, gold 400, each once per track.
The M3 costs 2,000 and the 911 5,000 (from `unlock.coins` in each car's JSON).

A new player who wins two of every three five-lap races on Normal, with three clean laps each, can
buy the M3 after 5 races and the 911 after 15. `tests/progression.test.ts` checks this path.

## Track unlocks

- Pinewood Park is open from the start.
- Summit Hill Climb opens with a quick-race win at Pinewood on Normal or Hard.
- Harbor Street Circuit opens with a win at Summit on Normal or Hard.

The rules are in `trackUnlocks` in `data/progression.json`.

## Medal times

Since the small-car rebalance, `timeTrial` in each track's JSON holds multiples of the pace car's ideal lap (see `small-cars-notes.md`). The original times, in seconds, were:

| Track | Gold | Silver | Bronze |
| --- | --- | --- | --- |
| Pinewood Park | 15.5 | 16.2 | 17.3 |
| Summit Hill Climb | 30.2 | 31.7 | 33.7 |
| Harbor Street Circuit | 22.1 | 23.1 | 24.6 |

How they were chosen: the expert AI driver on the centre slot laps in a Civic at 15.02 / 29.32 /
21.41 s (M2, before the M3 replaced it: 14.73 / 28.58 / 21.09, 911 14.38 / 28.50 / 20.81). Gold is about 3% over the Civic
expert lap, silver about 8% and bronze about 15%. Gold is hard but possible in the Civic, and
easier in faster cars. The track loader rejects times that aren't gold < silver < bronze.

## Other changes

- `createRace` takes `playerLane`; the AI rival takes the other lane. The default (lane 1) leaves
  the pinned races unchanged.
- The Pinewood ground plane is now a 64 × 64 grid instead of one quad. The single quad lost depth
  precision near the camera and let the grass show through the road and the lake at some camera
  positions. It was first seen in the time trial.

## Showroom menu

The menus follow the "Showroom" mockup (design canvas, Direction B).

- Title (`src/ui/titleScreen.ts`): profile strip (coins, medals, cars and tracks), sound and Settings buttons, and three mode tiles drawn in `src/ui/menuArt.ts`.
- Quick race and time trial share one setup screen (`src/ui/raceSetup.ts`): track list with outlines built from the centerline (`trackArt.ts`), an angled preview shot of the chosen track (`src/ui/images/`), side-view car cards (`carArt.ts`) with colors, and a dark race ticket with the options, coin payouts and Start.
- Locked tracks and unbought cars can be picked to look at; Start then reads "Track locked" or "Buy this car first".
- Styles are in `src/ui/menus.css`. Below 1000px the setup screen stacks into one column; below 760px the mode tiles stack.
- The preview images are screenshots. Retake them if a track's look changes.

## Not done

- Cups and rival ladders (on hold). The cars' `unlock.cup` names are still in their JSON but
  unused; for now cars are bought with coins.
- Ghosts aren't saved between visits, only best lap times.
