# M6 notes: polish

## Sounds (`src/audio/uiSounds.ts`)

All synthesized with Web Audio, like the crash and start beeps; every pitch, timing and level is a
named constant at the top of the file. `sound.ui(name)` plays one; mute silences them all.

- **click**: every menu button, tab and choice (one capture-phase listener in `main.ts`). A click
  right after another menu sound is dropped, so a button with its own sound doesn't click too.
- **install**: an impact wrench (motor whine, hammering rattle, ratchet clicks) when a part is
  fitted or removed; **purchase** (coin chime) first when the part is bought, and for a car.
- **win / lose**: a fanfare or two falling notes when a race ends (two players always cheer).
- **bronze / silver / gold**: one, two or three bells for a new time-trial medal.
- **finalLap**: two bells with the "Final lap!" toast.
- **tick / banner**: the results card's coin count-up and banner whooshes.

## Results card (`src/ui/results.ts`)

Place badge and title, finishing order, tiles (best lap, clean laps, offs or jump start), then the
coins count up from 0 with ticks and land on a chime, then banners slide in: new best lap, class
opened, class stage progress, new track, fastest lap of the race, clean race. `payRace` in
`main.ts` returns a `RaceRewardSummary` (coins, balance, banners) instead of text lines. Reduced
motion skips the count and the slides.

Save version 5 adds `raceBests` (best one-player race lap per track) for the new-best banner. The
first race on a track sets the record without a banner.

## Race HUD

A P1/P2 badge (gold while leading, pops on a change) from `playerPlace` in `src/sim/standings.ts`,
and a gap chip, green ahead and red behind, that freezes to the final margin once both cars have
finished. Two-player cards show each player's place. The info line is only shown outside races.

## Garage

Previewing a part animates the stats card: gained pips grow in one by one, pips that would be lost
pulse, changed values pop, and the class row shows a +/− rating chip.

## Garage access

The garage opens only from the title (or from the test track it leads to): races and time trials
hide the top-right garage button, ignore G and drop the results card's Garage button. Race in
the garage opens quick race setup with that car picked for player 1.

## Pause

Esc or the home button during a race, time trial or test drive opens a pause card (Resume,
Restart, Menu); leaving the tab or locking the phone opens it too. The race stands still and the
engines go quiet while it is open; Esc again resumes. Once the results card is up, Esc and the
home button go straight to the title.

## Phones and launch

- Short landscape screens (phones held sideways) get their own garage and results layouts, so
  nothing is cut off; the start lights drop below the lap card on narrow portrait screens.
- `public/manifest.webmanifest` with 192 and 512 px icons: phones can add the game to the home
  screen and launch it full screen in landscape. `og:` and Twitter tags use
  `public/og-image.png` (the title screen) as the link preview.
- The testing tools (+1000 coins, unlock all) are in the debug menu, which shows only in the dev
  server, or on the live site with `?testing` in the address. See `docs/performance-notes.md`.

## No text selection on phones

Holding the throttle is a long press, and iOS Safari took a long press on HUD or intro text as a
text selection and opened the magnifier, which then stayed. Every element now opts out of
selection and the touch callout in CSS (Safari ignored the rule on `body` for the elements
inside), and `src/ui/noSelect.ts` stops `selectstart` and clears any selection that slips through
on the next touch. The input quirks in `src/ui/input.ts` are unchanged.
