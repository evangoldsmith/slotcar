# Small cars and four-car races

## One scale for the whole game

Cars on the track are half the size of their models, in every mode (`CAR_SCALE` in `src/sim/tuning.ts`). The slots, the cameras and the box a tumbling car lands on match. The garage still shows cars at full size.

- **Lanes did not move.** Two slots 1.2 units from the center already split the 4.8-wide road evenly, so two-car lap times, medal times and rival tuning are unchanged. Time trials keep their single center slot.
- **Speeds did not change.** Small cars just look faster.
- **Cameras.** Chase and table view are the four-car prototype's. Follow is nearer and lower than the prototype's: about a third of the way to chase. All in `src/render/camera.ts`.

Scenery hides the car from each camera no more often than before the change. The table view improved most: on The Living Room the car was hidden at 42% of spots around the lap and is now hidden at 15%.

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
