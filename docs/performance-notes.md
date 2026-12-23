# Performance and the debug menu

## What made phones feel choppy

- **Uneven motion.** The race runs at 120 steps a second, and each frame drew the latest step. A frame that came a little early or late covered one or three steps instead of two, so the car crept and leapt even when the frame rate was fine. Frames now draw cars and cameras part-way between the last two steps (`src/render/carMotion.ts`). The simulation never sees this, so ghosts and pinned laps are unchanged.
- **Cars built from about 150 loose parts.** Two cars cost around 300 of the 300 to 400 draw calls in a frame. `src/render/carModels/mergeParts.ts` joins them; see [Cars](#cars).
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

## Cars

A finished car is drawn in 7 calls: the body, four wheels, the number roundel and the dark inside of the body. The model files still build it from about 150 parts with their own colors; three steps in `src/render/carModels/` make it cheap:

- **One mesh, one material.** `mergeParts.ts` and `skinBuilder.ts` join the parts and store each one's color, shininess and glow in the mesh. `carSkin.ts` is the material that reads them. A part with a picture on it, or a see-through one, stays on its own.
- **Corners stored once.** Triangles share corners wherever their shading matches, so the graphics chip has far fewer to work through.
- **Fine panels only where they show.** `addLoft` cuts the body finely beside the wheel openings and nowhere else, and the dark inside is a plain shell.

| Car           | Draw calls before | Now | Triangles before |    Now | Stored corners before |    Now |
| ------------- | ----------------: | --: | ---------------: | -----: | --------------------: | -----: |
| Civic         |                34 |   7 |           42,778 | 19,621 |               127,610 | 21,072 |
| Skyline GT-R  |                32 |   7 |           40,880 | 19,376 |               121,996 | 21,444 |
| 911           |                33 |   7 |           39,076 | 17,555 |               116,528 | 16,556 |
| M3            |                31 |   7 |           38,420 | 17,928 |               114,628 | 18,694 |
| Supra         |                27 |   7 |           32,536 | 10,149 |                96,896 | 18,261 |
| Mustang       |                25 |   7 |           31,838 |  9,784 |                94,882 | 11,222 |
| AE86          |                24 |   7 |           29,786 |  8,009 |                88,726 |  8,673 |
| F40           |                23 |   7 |           29,712 |  8,447 |                88,448 | 10,606 |
| MX-5          |                24 |   7 |           28,002 |  7,410 |                83,238 | 12,330 |
| Countach      |                25 |   7 |           26,200 |  7,893 |                77,956 | 11,565 |
| Bus           |                25 |   7 |           22,986 |  4,650 |                68,094 |  6,927 |

"Before" is the new, more detailed models with the older joining, which kept one mesh per look. In one frame of a four-car race in Quality mode, this took Harbor from 388 to 260 draw calls and from 449,000 to 347,000 triangles, and Pinewood from 551 to 426 and from 389,000 to 288,000.

If phones still struggle, raise `SECTION_STEP` in `surfaces.ts` first: it sets how finely the Civic, M3, Skyline and 911 are curved.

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
