# R3 council (session 10): acts 1 and library, as live after session 9
Three fresh Sonnet seats, no veto. Act 1 / library:

| Line | Act 1 | Library | Seat |
|---|---|---|---|
| 1 Readability | 3.0 | 3.0 | game feel |
| 2 Material richness | 3.5, 3.5 | 3.5, 3.5 | art director, brief keeper |
| 3 Lighting and mood | 3.0 | 4.0 | art director |
| 4 Level design | 2.5 | 3.0 | game feel |
| 6 Story and vibe | 3.0 | 3.5 | brief keeper |
| 8 Brief fidelity | 3.0 | 3.5 | brief keeper |
| 9 Comfort | 3.5 | 3.5 | game feel |

## Checked causes
- "Faceted lamp despite 32 sides": true, its *profile* had only 7 points. Now a ribbed paper globe (`kit.paper_lantern`).
- "No attic obstacle": there is one (the ship), but the 1.3 s shot interval missed it. A second one (trunk of books / lantern) was added anyway.
- "Motion blur under reduce-motion": there is no motion blur in the game. No action.
- "Flat rooftop light": houses on the sun side were tall enough to shade the flown roofs. They are now lower.
- "Smeared payoff room": low lightmap weight, and a shade shadow on its ceiling. Re-weighted, lit and furnished as a kitchen.

## Changes made (not re-scored)
Act 1: plank ceiling, lighter gable, curtains lit from the room side, trunk and lantern, striped washing, a third chimney making a narrow slot with the stamp, rooflights in the tiled slope, lower houses on the sun side, kitchen behind the far window.
Library: paper lamps, gilt-tooled atlases, real 3D city and photographed sky outside instead of painted cards.
Both: an act banner (place, hour, title), hint on a dark slip that leaves after six taps.

## Difficulty, measured
`tools/human.ts` flies late, noisy taps (sigma 70 ms, 0.10 m) along the widest route. Before the changes: act 1 0.39 deaths per run, library 0.93. Act 1 after: 0.35.

# Round 2 (session 11)
| Line | Act 1 | Library |
|---|---|---|
| 1 Readability | 3.5 | 3.5 |
| 2 Material richness | 3.5, 3.5 | 4.0, 4.0 |
| 3 Lighting and mood | 3.5 | 4.0 |
| 4 Level design | 3.0 | 3.5 |
| 6 Story and vibe | 3.5 | 3.5 |
| 8 Brief fidelity | 3.5 | 4.0 |
| 9 Comfort | 3.5 | 3.5 |

Every line rose or held; still under 4 on most, so R3 is NOT passed. Two look rounds are used up (SPEC limit): the gap is logged and work moves on.
Fixed after this round (in the final bakes started in session 11, not re-scored): ceiling board joints in the attic, shutter louvres as painted lines (the black smears were slats thinner than a lightmap texel), a striped awning and lamps on the payoff window, rug layers 8-10 mm apart (the library saw-tooth was z-fighting), a pale book bar against the green stacks, portrait FOV 88 -> 80.
Gap for R6: a real peak in the middle of act 1; a line of the letter during flight; brighter walls in the library's closing city; the hint over the washing line.
