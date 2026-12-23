# Four-car prototype

Quick race → Pinewood Park → Players → **4 cars**. Pinewood and quick race only. It pays no coins and saves nothing.

- **You + 3 rivals**: pick any of the four lanes. One rival of each driving style, at the chosen difficulty.
- **4 people**: everyone drives player 1's car, so only the lanes differ. Keys W, V, P and ↑, or a quarter of a touch screen each. One shared table view.

## How it works

- Four slots, 1.2 units apart, on the usual 4.8-wide road. Cars are drawn at half size and the cameras move in to match. Speeds and physics are the same, so lap times are too, and the small cars look faster.
- The race logic is in `src/sim/groupRace.ts`, apart from the two-car `race.ts`, so the finished game can't change. If four cars stay, the two should become one.
- Setup is in `src/modes/fourCar.ts`, the session in `src/modes/groupSession.ts`.

## Balance

`tests/groupRace.test.ts` holds four equal drivers' best laps within 2% of each other. The results card lists each lane, and with four people each one's best lap, to check it in play.

## Not done

Lane rotation, picking a car each, coins, cups, other tracks, split screen and rival difficulty tuned for three rivals.
