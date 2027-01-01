# R2 library look council, round 1 (session 5, 2027-01-01): summary

Six fresh Sonnet seats, scoring alone from `shots/sheet-library-{mid,low}.png` (final bake 2048/96 spp, KTX2,
dart first pass) plus the known-bad anchor `shots/b-l.png`. Brief: `BRIEF-FOR-SEATS.md`. Every seat ranked the
anchors correctly (5 > library > 1), so the panel stands. The brief keeper did not veto. No score reached 4.5,
so no adversarial re-score was needed.

| Line | Scores (seat) | Panel |
|---|---|---|
| 1 Readability | 2.5 game feel, 2.5 first-time player | **2.5** |
| 2 Material richness | 3.0 art director, 3.5 brief keeper | **3.0-3.5** |
| 3 Lighting and mood | 3.5 art director, 3.5 brief keeper, 3.0 mid / 2.5 low first-time player | **3.0-3.5** |
| 7 Performance | 3.0 (no frame-time numbers yet; sizes fine) | **3.0** |
| 8 Brief fidelity | 3.0 (stays at or below 3.5 until steering, city and in/out stills exist) | **3.0** |
| 9 Comfort | 3.0 provisional (bank, pitch and reduce-motion can't be judged from stills) | **3.0** |

No disagreements beyond half a point, so no challenge round.

## What the panel agrees on (iteration 1, in this order)

1. **Dart (all six seats).** It is too big, too bright and too flat, and it hides the path. Shrink it to about
   60 % (under 12 % of the frame) and dim it 15-20 %. Give it a lit side, a shadow side and a rim, a soft
   contact shadow, and back-lit translucency toward the window. It must not be the brightest large thing in
   the frame.
2. **Window blowout (four seats).** It clips to a flat white rectangle and loses its bars. Cap the sky
   card's emissive before AgX so the mullions read, lift the wall around the window with bounce (25-30 %),
   and give the shaft structure (mullion-barred cards). Later, at R3 with the camera: an exposure ease of
   about 0.6 s and at most 0.4 stops.
3. **Crushed shadows, no cool complement (three seats).** The shelf shadow sides go to black, so a value
   plane is missing. Add cool fill in the bake (a cool HDRI or area light from the window end, or raise the
   world strength with a cool tint) and lift the LUT's shadow split-tone toward bottle green.
4. **Hazard readability (three seats).** The atlas is a dark beam on dark shelves. Give every obstacle one
   shared language: a warm edge at least 15 % brighter than its background (3:1 against the floor), cream
   page edges facing the player, a baked light pool or contact shadow under it, and a bigger atlas (at least
   1.5 m). Keep a calm lane by dimming and desaturating the outer 25 % of the shelf walls so the aisle reads
   as safe air.
5. **Material (art director).** Worn lighter rims on shelf edges and skirting, two plank tones with scuffs on
   the floor, stronger wood grain, and clutter every metre (bookends, a cart, papers).
6. **Performance (measured next).** Log p95 frame time, draw calls and triangles on mid with 4x CPU throttle.
   Then drop mid MSAA and the half-float target if they cost 30-40 %, halve the shaft cards, and keep
   the dust on mid and high only.

Seat files: `brief-keeper.md`, `art-director.md`, `game-feel.md`, `mobile-perf.md`, `motion-comfort.md`,
`first-time-player.md`. RUBRIC allows at most two look iterations on the library: this is round 1 of 2.
