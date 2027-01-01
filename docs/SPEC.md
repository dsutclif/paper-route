> **SUPERSEDED 2027-01-01 (session 2).** This describes the side-view build (tag `v0-sideview`), which misread Doug's brief. Read `docs/BRIEF.md` and README START HERE. Rewrite this file for the first-person restart; keep only what START HERE lists as reusable.

# Paper Route — design spec (source of truth)

A letter, folded into a paper dart by a kid at dawn, flies across a city to reach one person by nightfall. Flappy-style one-touch flight through a cutaway city: rooftops and streets outside, offices, a library, a laundromat, a stairwell and the subway inside. Windows are both the obstacles and the doors between worlds.

Research behind every decision: `docs/research/*.md` (game design, level design, mobile tech, visuals, agentic dev). Decisions and their reasons: `docs/DECISIONS.md`.

## Pillars
1. **One thumb, two axes.** Tap to flap; where you tap steers left or right. Never a second input type.
2. **Diorama city.** Every space is a lit cutaway set, like a stage: real-feeling materials (brick, plaster, wood grain, book cloth, paper fibre) in stylized shapes, with baked light and a time of day that moves from dawn to night.
3. **Fair and fast.** Small hitbox, telegraphed hazards, restart in under 1 s, every gap proven reachable by a bot.
4. **The letter is the story.** The plane is the letter. Each space you cross unfolds another line of it in handwriting. The ending is the letter arriving.
5. **Runs smooth on a 2019 phone.** 60 fps target, adaptive quality, under 5 MB first load.

## Controls (DECISIONS: D1)
- **Tap the right half** of the screen: flap and push right. **Tap the left half**: flap and push left. The plane always glides in the direction it faces at cruise speed; tapping the other side turns it (a quick wingover).
- **Hold** after a tap: glide (gravity eased, nose levels). Release: nose drops, the plane speeds up.
- Keyboard: Left/Right or A/D = flap that way, Space/Up = flap forward, hold = glide.
- **One-button option** (settings): a tap anywhere flaps forward; the plane turns by itself at turn gates. For accessibility and for players who want pure Flappy.
- Feel numbers live in `src/sim/tuning.ts` (single tunables file). Input buffered 100 ms; collisions forgive a graze (shallow contact at low angle = scrape and slow, not death).

## The journey (one run, about 3 minutes; checkpoints at every window)
| Act | Space | Time of day | Axis | New idea taught |
|---|---|---|---|---|
| 1 | Mina's bedroom and the rooftops | Dawn | → | Flap, glide, washing lines |
| 2 | Street of signs, then in through a window | Early morning | → then ↓ | Turning, awnings, the first window |
| 3 | Office floor | Morning | ← | Desks, lamps, ceiling fans (timed) |
| 4 | Light well climb | Midday | ↑ | Updraft vents, zig-zag climbing |
| 5 | Library, then the laundromat | Afternoon | → ← | Shelf canyons, dryer exhaust lifts, hanging sheets |
| 6 | Stairwell dive into the subway | Dusk | ↓ → | Diving, oncoming train light |
| 7 | Over the night roofs to Grandma's window | Night | → | Payoff: low difficulty, the letter arrives |

Each act is intro (safe) → build → peak → release, with a story beat in the release. Inside an act, chunks are picked by seed from a hand-made template pool, so runs vary while the story spine stays fixed.

**Modes:** Journey (checkpoints, the story) and Daily Route (same seed for everyone that day, one life, spoiler-free share text). Unlocks are cosmetic only (paper and fold styles). No accounts, currencies or ads. Save in localStorage.

## Obstacle language
- **Hazards** read as one family: darker, saturated red-orange accents + motion (fans spin, lamps swing). **Safe air** is lit warm. Windows are the brightest thing at the end of a chunk.
- Static: shelves, book stacks, desks, lamp stems, pipes, chimneys, signs, washing lines.
- Periodic (telegraphed 0.6-1 s ahead): ceiling fans, swinging lamps, pigeons, blinds, a passing train.
- Assistive air: vents, radiators, dryer exhausts lift (warm shimmer lines); AC grilles push down.
- Brushable: hanging sheets, paper stacks (slow you, don't kill).
- Every gap is sized from the physics envelope (max climb per flap, fall rates) with a jitter margin and checked by the bot.

## Visual direction (DECISIONS: D3, D4)
- Perspective camera with a narrow field of view looking at the gameplay plane: rooms are real 3D cutaway boxes, parallax is real depth.
- One custom shader for the world: texture atlas × baked ambient occlusion (vertex colour) × key/fill/ramp light + normal detail on hero surfaces + rim light + light cards (fake lamps, god rays) + depth fog tint + time-of-day grade. No real-time shadows: blob shadows and baked occlusion.
- Textures are generated on the device at load (canvas): brick, plaster, wallpaper, wood, book spines, paper, glass, concrete, tile, with matching normal maps made from their height. This keeps the download tiny and lets every building vary.
- One final pass: colour grade per zone, vignette, grain. Bloom only on high tier, at half resolution.
- The plane is a real classic dart fold, built from its fold geometry, with paper translucency and crease shading.
- Camera: looks ahead in the travel direction (hazards visible ≥ 1.2 s ahead), eases out outdoors and in indoors, a short shake only on a crash.
- UI: paper cards, handwriting, rubber stamps and postmarks ("POSTMARKED: LAUNDROMAT"). Crisp DOM text over the canvas.

## Audio
All procedural WebAudio (no files): wind bed that follows speed, paper flaps, crumple on crash, a zone ambience per space (city hum, office air, dryer rumble, subway), and a gentle generative melody with layers that rise near hazards. Indoor spaces low-pass the outside.

## Performance budget (DECISIONS: D2)
- 60 fps target; simulation fixed at 120 Hz with interpolated rendering; zero allocations per frame.
- Draw calls ≤ 80 typical, 120 hard cap. Triangles < 100k. Texture memory < 96 MB.
- Pixel-ratio caps by tier: low 1.0, mid 1.5, high 2.0; drawing buffer ≤ 1.3 MP low, ≤ 2.5 MP high. Dynamic resolution in coarse steps.
- First load < 3 MB gzipped, interactive < 3 s on 4G. WebGL context loss recovered. Low Power Mode (30 fps) detected and handled.

## Definition of done
Every entry in `features.json` passes with evidence, the review panel scores every rubric line ≥ 4/5 (`docs/RUBRIC.md`), the perf script holds p95 frame time ≤ 16.7 ms at 4× CPU throttle on the mid tier, the bots prove every chunk fair, and the game is live on GitHub Pages.
