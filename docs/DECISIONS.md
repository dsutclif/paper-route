# Decisions (why, so they are not re-argued)

**D1 Controls: tap side = flap that way; hold = glide; one-button mode as an option.** Research (game-design.md) recommends one input type and warns that a second input made Alto "too hectic". Doug asked for left/right as well as up/down. Tapping a screen half keeps one input type (a tap) and one thumb, and gives real 2-axis control. In most chunks you tap only the travel side, so it plays like Flappy; turns are telegraphed by the level. The one-button option covers players who want pure Flappy and accessibility.

**D2 Engine: Three.js WebGLRenderer (WebGL2), no WebGPU.** mobile-tech.md: WebGPURenderer is still experimental and iPhone X-era devices can't run it. Fixed 120 Hz sim (finer than the 60 Hz suggested, so collisions with thin obstacles stay exact at speed; cost is trivial) with interpolated rendering.

**D3 Materials: baked-light "stage" shading, not real-time PBR.** visuals.md verdict table: Inside/Limbo and Little Nightmares get richness from hand-placed fake light on a fixed camera. We keep PBR-style *inputs* (albedo, height→normal, roughness-as-spec-mask) in procedurally made textures, but light them with a cheap custom shader (key + fill ramp, rim, light cards, baked AO). No real-time shadows, SSAO, SSR, TAA or full-res bloom.

**D4 Assets made in code first, Blender for hero props only if the art review asks.** Procedural textures on device keep the first load tiny and give per-building variety. Geometry is built from parametric modules with bevels and baked vertex AO. If the panel says props read as primitive, hero props (lamp, fan, chair, plant) move to a Blender-by-script bake (memory rule: no Meshy).

**D5 Level generation: fixed story spine, seeded chunk choice inside each act** (Dead Cells hybrid, level-design.md). Chunks declare entry/exit bands and axis; turn chunks join axes. Every chunk is proven by an envelope bot with ±80 ms jitter.

**D6 Difficulty: fixed ramp by act, visible assist option, no hidden rubber-banding** (level-design.md: hidden DDA loses trust).

**D7 Title: "Paper Route"** (working title kept). game-design.md found only an obscure itch.io game with the name. The niche is crowded, so the hook is the window transitions and the cutaway city, not the word "paper".

**D8 Autonomy: files as memory** (agentic-dev.md): START HERE in `README.md`, `features.json` flipped only with evidence, builder never grades its own art (fresh reviewer seats score against `docs/RUBRIC.md` with calibration shots), small green commits, tag good checkpoints.

**D9 Plane readability on phones (2027-01-01, session 2).** At the ARCHITECTURE view widths (12-16 u) a 1 u dart is ~25 px wide in portrait and ~3 % of the screen in landscape (visible height 14 → width 30 u). The dart is now drawn 1.35× its hitbox scale (`VISUAL_SCALE` in planeMesh.ts; hitbox unchanged in tuning.ts), and the landscape minimum visible height is 11 u (`MIN_VIS_H` in camera.ts). Reviewers should re-check plane readability at M2.

**D10 Restart as a first-person 3D game (2027-01-01, session 2). Supersedes the camera/axis parts of D1, D3, D4, D5, D9.** Doug's brief said "2d (l/r as well as up down) 1p": he meant first-person view with two steering axes. Session 1 built a side-scroller. He also judged the M1 look "less textural than South Park paper cutouts". Causes, so they are not repeated: (1) "1p" was never defined back to him, and the view was mentioned once, buried in the visuals section of the plan; (2) the research only studied side-on games; (3) the build dropped the research's own look recommendations (visuals.md §3: Blender-baked lightmaps, CC0 scanned seed textures from Poly Haven/ambientCG, glTF + KTX2) for all-procedural textures on plain boxes (D4), chasing a 3 MB first-load cap nobody asked for; (4) no look target was proven on a still before building; (5) his words were not in the repo, so later sessions checked against the spec, not the brief. The brief is now docs/BRIEF.md and wins over every other doc. D4 and the 3 MB cap are dropped: quality first, with streaming/compression to stay smooth.
