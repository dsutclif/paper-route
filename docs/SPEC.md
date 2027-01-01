# Paper Route — design spec (first-person restart, session 3, 2027-01-01)

Source of truth below `docs/BRIEF.md`. Research: `docs/research/*.md` (new for the restart: `first-person-and-look.md` summarises `fp-games.md`, `web-showcases.md`, `mobile-gpu-costs.md`, `assets-pipeline.md`). Reasons: `docs/DECISIONS.md` (D10 onward).

## How I read the brief (BRIEF.md, line by line)
| Doug's words | What it means here | Where it lands |
|---|---|---|
| "a 2d (l/r as well as up down)" | Two steering axes only: left/right and up/down. Forward motion is automatic. | Flight model: the dart moves along a route rail; the player controls a 2-D offset (x, y) across the rail's cross-section. Left/right is a real choice in every act (split paths, sideways gaps). D11, D14. |
| "1p version" | First-person: the camera is the letter's nose; the dart tip shows at the bottom of the frame. No side view, no chase camera. | Camera. D10, D11. |
| "of Flappy bird" | Gravity always pulls; a tap lifts; gaps to thread; instant restart; simple to learn, hard to master. | Controls, obstacle language, restart < 1 s. |
| "takes place in a city" | Everything is one city across one day. | The journey table. |
| "alternatively takes you through indoor and outdoor landscapes" | Inside and outside alternate: every act crosses at least one window, and no more than two indoor spaces run back to back, except the one underground descent laundromat → stairwell → subway (D14). | Journey table, In/Out column. |
| "not only windows but also indoor objects like books create obstacles" | Windows are obstacles (frames to thread) and indoor props are obstacles: books, shelves, desks, lamps, fans, machines, rails. | Obstacle language. |
| "rich visual landscape with realistic finishes and textures built in a highly stylized way" | Real scanned materials (CC0 PBR) and baked light, on stylized shapes: chunky bevelled forms, exaggerated proportions, a colour key per space. | Look. D12. |
| "a plane based on a real paper plane shape you could actually fold" | The classic dart, built from its real fold sequence, with crease shading and paper texture. | Dart. |
| "I'm not the first ... research what has worked" | research/*.md, including the new first-person research. | Research files. |
| "wherever there is a challenge or barrier ... address it in a way that builds the aesthetic / story / vibe" | Each constraint becomes a story or look feature (table at the end). | "Barriers as features". |
| "commercial indie game inspired by AAA studio level design" | Authored spaces with landmarks, leading light, windows as framed payoffs, intro/build/peak/release per act. No random clutter. | Level design. |
| "must run in browser on mobile smoothly" | 60 fps on mid and high phones, 30 fps floor on low, quality tiers, streaming. | Performance. |
| "rich, realistic, stylized, playable, and smooth on most smartphones and browsers" | Done = council ≥ 4 on every rubric line + measured perf + bots prove every segment. | Definition of done. |
| "within max 1 week worth of tokens" | Ledger in START HERE; stop at 95 %. | README. |
| "Replace Procedural Primitives with PBR & Shaders?" | Yes: modelled and baked assets with PBR materials replace procedural boxes. Procedural only for grime or detail layers. | D12. |
| "image quality ... miles away from AAA ... less textural than south park paper cutouts" | The look is proven on stills, scored by fresh seats against calibration shots, before any gameplay. | Milestone R2. |

## Pillars
1. **You are the letter.** First-person from the dart's nose, tiny in a real-scale city: books are cliffs, a ceiling fan is a storm.
2. **Two thumbs, two axes, one verb.** Tap lifts. Which side you tap steers. Both thumbs lift straight up.
3. **Rich, lit, authored spaces.** Baked light on real materials, one colour key per space, windows glowing at the end of every room.
4. **Fair and fast.** Readable at speed, hitbox smaller than the dart, restart in under a second at the last window.
5. **Smooth on most phones.** Quality tiers chosen by measurement, spaces streamed one ahead.

## Flight model (D11; numbers are starting values in `src/sim/tuning.ts`, tuned by play and bots)
- The dart travels along a **route rail** (a spline through each space) at a fixed speed per space: indoor 4.5 m/s, outdoor 6.5 m/s, eased over 1.5 s between spaces (fp-games rec 1). Curves in the rail are the level's turns; the player never has to steer around a corner.
- The player controls the **offset** (x lateral, y vertical) inside the rail's corridor (about 3 m wide x 2.4 m tall indoors, wider outdoors; real walls and props bound it).
- (Numbers superseded by D18 and `tuning.ts`.)
- **Vertical:** gravity 5 m/s²; a tap sets vy = +1.7 m/s (Flappy impulse); **holding** after a tap glides: gravity x 0.35, fall speed capped at 0.9 m/s.
- **Lateral:** a tap on the left side adds vx −1.0 m/s, right +1.0 m/s, damped with a 0.3 s time constant: **one side tap moves the dart about 0.3 m sideways**; holding a side keeps drifting that way at up to 0.9 m/s. Both thumbs (within 80 ms) lift straight. Portrait uses three zones 40 / 20 / 40 % (centre = straight). (Level designer: the earlier 0.56 m per tap overshot the gaps.)
- **Dive:** not tapping is the dive; on sloped rail sections gravity acts along world down, so downhill rails speed the fall (stairwell).
- Gaps are never under 0.65 m, 1.1 m+ in intros (D18).
- Input buffer 100 ms. Keyboard: A/D or arrows = side taps, Space/W = straight tap, hold = glide.
- **Optional tilt** steering and a **one-button mode** (tap anywhere = straight lift; lateral auto-follows the rail's safe line), both offered on first run and built in R3, not later.
- A tuning panel (`?tune`) exposes every number for feel passes.
- Hitbox: sphere of radius 0.06 m (about 80 % of the 0.15 m dart half-span). Grazes (contact angle < 20°) scrape and slow, not crash.

## Camera and comfort (fp-games recs 5, 7, 8)
- Camera at the dart's nose; the dart's rear wings and fold line show at the bottom of the frame (the player's body, and a collision cue).
- FOV per aspect (motion-comfort seat's arithmetic): landscape 19.5:9 vertical 55° (≈ 97° horizontal), portrait 9:19.5 vertical 88° (≈ 46° horizontal), interpolated by aspect in between; fixed, never pulsed.
- Bank follows lateral speed, capped at 6°; pitch follows vy, capped at 5°; camera height follows the dart with 0.1 s smoothing so a tap reads as a lift, not a jolt. Rail curves: radius ≥ 9 m indoors / 12 m outdoors, yaw ≤ 30°/s, no hazards inside a curve; the camera looks 0.6 s ahead along the rail so turns are seen 1 s early (D14). **Reduce motion** (settings, also set when the OS asks): bank, pitch sway, shake and wind streaks off.
- Speed is told by edge wind streaks, dust motes and passing detail, not by FOV.
- **Landscape first** (two thumbs), portrait supported. No full-screen flashes, < 3 flashes/s. Haptic tick on tap (Android), crunch on crash; an audio cue for every timed hazard.
- **Depth cues for thin obstacles:** a soft dart shadow on the surface below/ahead, a rim on every collider edge, and nothing thinner than 2 px at 5 m on a 720-px-tall screen.

## The journey (a clean run is about 2-2.5 minutes, 60-90 m per space, D17; checkpoint at every window)
| Act | Space | In/Out | Time | New idea taught |
|---|---|---|---|---|
| 1 | Mina's bedroom desk → out her window over the dawn rooftops | in → out | Dawn | Lift, glide, aerials and washing lines |
| 2 | Street of signs, awnings, a bus → in through an office window | out → in | Early morning | Left/right choice, the first window |
| 3 | Office floor: desks, monitors, lamps, ceiling fans → out the far window | in → out | Morning | Timed hazards (fans) |
| 4 | Light well up between buildings, vents → in through the library skylight | out → in | Midday | Climbing in updrafts |
| 5 | Library shelf canyons → out onto a fire-escape alley with washing lines | in → out | Afternoon | Narrow gaps, split paths |
| 6 | Through a basement window: laundromat (dryer lift, sheets) → stairwell dive → subway, train | in (one descent) | Dusk | Assistive air, diving, the oncoming train |
| 7 | Up a subway grate to the night roofs → Grandma's lit window | out → in | Night | Payoff: calm, the letter arrives |

Each act: intro (safe, shows the new idea) → build → peak → release with a story beat, and at least one sideways choice (two lines through, the riskier one with a reward: a postmark stamp or a slipstream). **Windows are the checkpoints and the doors between out and in.** Build order by payoff (pre-mortem): library + one rooftop first (R3), then acts 3, 7, 5, 2, 4, 6.

## Obstacle language (fp-games recs 2-4, 9, 11)
- **Lookahead ≥ 2 s** of readable space for two-axis decisions (≥ 9 m indoors, ≥ 13 m outdoors), checked by a bot line-of-sight test; fog and room depth are set from this.
- **Safe air is lit warm**; the way through is where the light is (window glow, lamp pools). Hazards are darker (≥ 3:1 value contrast against safe air, so the language survives colour blindness) with a thin rim light; moving hazards add a shape cue (stripes, a sweeping shadow) and a 0.5 s telegraph (sound + glint).
- Gap sizes: see Flight model; every gap proven by the bot with jitter.
- Nothing hides the next gap: clutter stays outside the corridor or behind the decision point.
- Static: book stacks, shelves, desks, monitors, lamps, pipes, aerials, signs, washing lines, window frames. Periodic: ceiling fans, swinging lamps, pigeons, blinds, dryer doors, the train. Assistive: vent and dryer updrafts (visible shimmer and dust). Brushable: sheets, paper stacks (slow, no crash).

## Look (D12; targets per space in research/web-showcases.md)
- **Baked light on real materials.** Spaces are built in Blender by script from CC0 scanned PBR textures (Poly Haven, ambientCG), Kenney CC0 models and scripted hero props, bevelled, with lightmaps + AO baked in Cycles and exported as glTF (meshopt, compressed textures).
- **Lightmap density by distance to the rail** (tech artist): ~150 texels/m within 1.5 m of the rail, ~40 beyond; hero props get their own bake. A small shader patch lets the normal map modulate the baked light; a tiling micro-detail normal shows grain at 0.1 m.
- **Stylization lives in the assets, not only in post:** albedos palette-clamped and slightly painterly (simplified colour, edge wear from baked curvature), the lightmap passes a per-space colour ramp, and the scripted LUT applies after AgX.
- **Runtime shading:** PBR materials with the baked lightmap and AO, plus an HDRI environment for specular and reflections, so finishes (varnish, glass, metal, paper) read. One live light only where something moves (train headlight, swinging lamp).
- **Stylization:** chunky bevelled shapes, slightly exaggerated proportions, a strong colour key per space (one key hue + one complement), painterly fog that lightens and cools with distance, light-shaft cards and dust motes.
- **Post (one merged pass):** AgX tone mapping, a LUT grade per space, gentle bloom on windows and lamps, vignette, fine grain. High tier adds screen-space AO (N8AO) and real-time shadow for moving props.
- **The dart** (seen whole on the title, crash and end cards; its crease pattern matches the fold diagram in `docs/dart-fold.md`): the classic dart from its real folds, warm paper texture with fibres, crease normals, light showing through (back-lit translucency), handwriting ghosting through from the letter side.
- **Proven on stills first (R2):** one indoor vista (library) and one outdoor vista (dawn rooftops), rendered by the game (never Blender renders), captured at phone size on the **low and mid tiers**, each scored ≥ 4 on rubric lines 2-3 by fresh seats against the anchors in RUBRIC.md. At most two look iterations per still, then the best ships and the gap is logged. R2 also flies a greybox rail through the library so look and flight meet early.
- **Fallback kept alive:** if a bake fails or costs too much, a space can ship unbaked (PBR + live lights + shader AO) at lower quality.

## UI and story
The story spine from v0 stays: Mina's letter to Grandma, a line of it per act in handwriting, a postmark stamp at each window ("POSTMARKED: LAUNDROMAT"). UI is paper cards and stamps in crisp DOM text. Modes: Journey (checkpoints) and Daily Route (one life, seeded hazard timing, spoiler-free share text). Save in localStorage. No accounts, ads or currencies.

## Audio
Reuse `src/audio/*` (procedural WebAudio): wind bed following speed, paper flutter on taps, crumple on crash, a zone ambience per space, generative melody layers. Indoor spaces low-pass the outside. SPEED_REF retuned to the new speeds.

## Performance (research/mobile-gpu-costs.md §16)
- Three.js `WebGLRenderer` (WebGL2) + pmndrs `postprocessing`. Fixed 120 Hz sim, interpolated render, no per-frame allocations.
- Tiers: **low** 30 fps, DPR 1.0, no post except tone map + grade, lightmaps half-res; **mid** 60 fps, DPR 1.5, one merged post pass; **high** 60 fps, DPR 2.0, + N8AO, shadows, full-res lightmaps. Auto step-down on sustained frame-time over budget, remembered per device.
- Budgets (visible): draw calls ≤ 80 / 150 / 250; triangles ≤ 150k / 300k / 600k; GPU textures ≤ 200 / 320 / 500 MB.
- Textures ship as **KTX2** (ETC1S colour, UASTC normals/lightmaps) from R2, encoded with npm `ktx2-encoder` (no toktx install); WebP only as fallback (D13 revised: WebP decodes to RGBA8, ~22 MB per 2K texture).
- Size gates in CI: per space ≤ 25 MB download, ≤ 128 MB decoded textures, ≤ 250k triangles; the deploy fails above them.
- No phone in the loop: perf is measured with Playwright mobile emulation at 6x CPU throttle plus `renderer.info` memory accounting; the deploy push gives Doug a `?q=low` link too.
- Streaming: the current and next space are resident; the next loads and compiles (`compileAsync`) during the current one; older spaces are disposed. First playable load < 8 MB, time to first flight < 5 s on 4G.
- WebGL context loss recovered; Low Power Mode handled.

## Barriers as features
| Barrier | Turned into |
|---|---|
| Phones can't afford real-time GI | Baked light is the look: each space is a lit diorama at a fixed time of day, and the day moves across the acts. |
| Loading big spaces | Each window is a loading door: the letter glides through a short lit frame while the next space streams in. |
| Thin obstacles are hard to see at speed | Light leads the eye: warm safe air, rimmed dark hazards, glowing windows. |
| Nausea in first-person | The letter flies level like a real dart; reduce-motion toggle; no FOV pulses. |
| Thumb hides the screen | Landscape two-thumb taps at the edges; the action is in the centre. |
| Procedural boxes looked cheap | Scanned materials + Blender-baked light + hero props. |

## Definition of done
Every `features.json` entry passes with evidence; the build council scores every `docs/RUBRIC.md` line ≥ 4 (brief keeper has veto); perf measured within the tier budgets (p95 frame time, draw calls, memory) on the mid tier with 4x CPU throttle; bots prove every segment fair; live on GitHub Pages.
