# Small cars and four-car races

## One scale for the whole game

Cars on the track are half the size of their models, in every mode (`CAR_SCALE` in `src/sim/tuning.ts`). The slots, the cameras and the box a tumbling car lands on match. The garage still shows cars at full size.

- **Lanes did not move.** Two slots 1.2 units from the center already split the 4.8-wide road evenly, so the racing lines are unchanged. Time trials keep their single center slot.
- **Speeds came down.** Small cars look faster at the same speed, so everything now runs at 0.8 pace. See "How to tune the speed".
- **Cameras.** Chase and table view are the four-car prototype's. Follow is nearer and lower than the prototype's: about a third of the way to chase. All in `src/render/camera.ts`.

Scenery hides the car from each camera no more often than before the change. The table view improved most: on The Living Room the car was hidden at 42% of spots around the lap and is now hidden at 15%.

## How to tune the speed

All of it is in `src/sim/tuning.ts`. Change a value, save, and `npm run dev` reloads.

| To change | Edit | Now |
| --- | --- | --- |
| How fast every car is | `PACE` (1 = the old speed) | 0.8 |
| How much faster the fast cars are | `TOP_SPEED_PER_POINT` | 1.1 × `PACE` |
| How much harder they launch | `LAUNCH_ACCELERATION_PER_POINT` | 2.4 × `PACE`² |
| How much better they corner | `GRIP_PER_POINT` | 0.42 × `PACE`² |

- `PACE` works like slow motion: speeds are multiplied by it, and accelerations, grip and gravity by its square. Corners need the same braking, and medals, rivals, the mph readout and the engine sound follow.
- Change the three `PER_POINT` values together, or one stat becomes the only one worth buying. `npm run balance` shows what each is worth (now about 5% of a lap from stat 1 to 10; it was 8 to 9%).
- After a `PER_POINT` change, check the garage cars' classes at the end of `npm run balance`. The class limits are in `data/classes.json`.
- `npm run difficulty` shows how far each rival is off the ideal lap.
- `npx vitest run -u` updates most of the pinned lap times; a few are written into the tests by hand.

| Car | Top speed before, units/s | Now |
| --- | --- | --- |
| Civic Type R | 30 | 24.4 |
| F40 | 42 | 29.7 |

Medal times in each track's JSON are now multiples of the ideal lap of the class's pace car (gold 0.94 = 6% under it). Saved best laps are cleared once (save version 7), because laps from the faster cars could not be beaten. Medals and coins stay.

## Crashes

A flying car now hits the floor as it is drawn (`src/sim/floor.ts`): road, bridge decks, the mountainside, the rug and the desert ridge. Its body box is measured from each model. The numbers are under "deslot, tumble and respawn" in `src/sim/tuning.ts`; `DESLOT_FORWARD_SHARE` and `DESLOT_UP_SPEED` set how far and how high a car goes, `TUMBLE_GRAVITY` how fast it comes down.

## Bridges and the start banner

Both are lower, to stay under the follow camera. Bridge heights are `crossover` in each track's JSON, checked by `npm run validate-tracks`. The chase camera dips under bridges, and both dip before a tunnel mouth.

## Four-car races

Quick race → Players → **4 cars**, on every track. They pay no coins, save nothing and don't open tracks.

- **You + 3 rivals**: pick any of the four lanes. Rivals use the track's own difficulty settings; on Easy and Normal there is one of each driving style, on Hard all three are the expert.
- **4 people**: everyone drives player 1's car, so only the lanes differ. Keys W, V, P and ↑, or a quarter of a touch screen each. One shared table view.

Four slots sit 1.2 units apart on the usual road (`src/modes/fourCar.ts`). The race logic is `src/sim/groupRace.ts` and the session `src/modes/groupSession.ts`, still separate from the two-car `race.ts` and `session.ts`.

Gap between the fastest and slowest of the four lanes, best laps of a near-perfect driver:

| Track                 | Civic |  F40 |
| --------------------- | ----: | ---: |
| Pinewood Park         |  1.0% | 0.6% |
| Summit Hill Climb     |  0.9% | 0.7% |
| Harbor Street Circuit |  1.3% | 0.7% |
| Desert Canyon Run     |  0.2% | 1.3% |
| The Living Room       |  1.2% | 2.5% |
| Theme Park            |  0.3% | 0.5% |

`tests/groupRace.test.ts` holds the Civic's gap under 2% on every track.

## Not done

Merging the two-car and four-car race logic, lane rotation, a car each for four people, coins, four-car cups, and rivals tuned for racing three at once. The track pictures in the menu still show the old, wider slots.

## Title screen, track pictures and loading screen

- **Title backdrop:** four cars race around Pinewood in a pack (`src/sim/showRace.ts`; the `SHOW_` values in `src/sim/tuning.ts`). The camera follows them from nearer than before and keeps them left of the logo on wide screens (`ORBIT_RADIUS`, `ORBIT_HEIGHT` and `PLACE_WIDE` in `src/render/titleScene.ts`).
- **Track pictures:** `npm run track-pictures` retakes them all, and the link preview image, with the same four cars. The camera spots are in `tools/track-pictures/shots.ts`. Run it after changing how tracks or cars look.
- **Loading screen:** part of `index.html`, so it shows while the game downloads, and lifts when the first picture is drawn and the font is ready (at most 2 s for the font). It also covers the building of a race, time trial or test drive, for at least 0.45 s (`MIN_SHOWN` in `src/ui/loading.ts`). If the game can't start, it says so.
