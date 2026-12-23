# Performance and the debug menu

## What made phones feel choppy

- **Uneven motion.** The race runs at 120 steps a second, and each frame drew the latest step. A frame that came a little early or late covered one or three steps instead of two, so the car crept and leapt even when the frame rate was fine. Frames now draw cars and cameras part-way between the last two steps (`src/render/carMotion.ts`). The simulation never sees this, so ghosts and pinned laps are unchanged.
- **Cars built from about 150 loose parts.** Two cars cost around 300 of the 300 to 400 draw calls in a frame. `src/render/carModels/mergeParts.ts` joins parts that look alike.
- **Shadows.** Every frame drew most of the scenery a second time for the shadows.
- **90 Hz screens** were held to 45 frames a second by the frame limiter (`src/loop.ts`). They now get 90; 120 Hz screens still get 60.

Most draw calls in a frame, over 8 spots around each track with two cars:

| Track                 | Before | Quality now | Performance now |
| --------------------- | -----: | ----------: | --------------: |
| Pinewood Park         |    658 |         403 |             196 |
| Summit Hill Climb     |    690 |         435 |             197 |
| Harbor Street Circuit |    534 |         279 |             145 |
| Desert Canyon Run     |    414 |         159 |              92 |
| The Living Room       |    652 |         417 |             164 |
| Theme Park            |  1,440 |       1,185 |             193 |

Simpler scenery was tried on paper and dropped: hiding every small prop saves only a few draw calls and almost no triangles, because the cars and shadows were the cost.

## Graphics modes

Set in Settings; phones and tablets start in Performance. Changing it reloads the page, since edge smoothing is fixed when the page loads. The values are in `src/render/graphics.ts`.

|                    | Quality           | Performance                                          |
| ------------------ | ----------------- | ---------------------------------------------------- |
| Shadows            | Redrawn per frame | Scenery drawn once per track, a soft spot under cars |
| Highest resolution | 2×                | 1.5×, lower while frames run slow                    |
| Edge smoothing     | On                | Off on screens of 2× and sharper                     |

In Performance mode the shadows of moving scenery (rides, flags) stay still.

## Debug menu

The bug button on the title screen, or Debug on the pause card. It exists in `npm run dev`, and on the live site with `?testing` in the address.

- **Frame rate counter** (also the \` key): frames per second, average and worst frame time, our code's share of it, late frames, draw calls, triangles, resolution, and a graph of the last 120 frames. The line across the graph is 60 Hz.
- **Smooth motion** and the **graphics overrides**: switch one thing at a time to see what it costs on a real phone.
- **Rival info**: driving style, skill, catch-up and gap, live.
- **Autopilot** and **race speed**: get through a race or a cup quickly. Both reset when the page reloads.
- **Progress**: +1000 coins, coins to 0, unlock all cars and tracks, open all cup levels.

If "code" is far below the frame time while frames come late, the phone's GPU is the limit: try a lower resolution. iPhones in Low Power Mode hold every web page to 30 frames a second, whatever the game does.
