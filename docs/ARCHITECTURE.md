> **SUPERSEDED 2027-01-01 (session 2).** This describes the side-view build (tag `v0-sideview`), which misread Doug's brief. Read `docs/BRIEF.md` and README START HERE. Rewrite this file for the first-person restart; keep only what START HERE lists as reusable.

# Architecture (decided in session 1; change only with a DECISIONS entry)

## Scale and camera
- 1 world unit = 25 cm. Plane ≈ 1 u long. Room height 2.7 m ≈ 11 u. Desk 3 u, bookshelf 8 u, book ≈ 1 u, door 8 u, window 5 u tall with sill at 3.6 u, building floor-to-floor 13 u.
- Gameplay plane is z = 0. Sets extend behind it (z < 0, back walls at z ≈ -6 indoors) and a little in front (foreground silhouettes, z > 0, sparse).
- Perspective camera, narrow FOV (~28°), looking down -z. Visible width: indoor 12 u, outdoor 16 u in portrait; in landscape use visible height = 14 u minimum (width from aspect). Camera x leads the plane in its facing direction (plane sits ~25 % from the trailing edge, so hazards are ≥ 1.2 s ahead at cruise), y leads with vy on dives. Smooth damp ~0.25 s. Zoom eases between spaces. Shake only on crash.
- Rooms are real 3D cutaway boxes (back wall, floor, ceiling, side walls) seen through the missing front wall: the "dollhouse" look; floors above/below show as neighbouring lit boxes in portrait.

## Simulation (src/sim, pure TS, no DOM/three imports, runnable in Node for bots)
- `tuning.ts`: every feel number. `plane.ts`: state + `step(state, cmd, level, t)` at fixed 120 Hz. Render interpolates between the last two states.
- Plane: x, y, vx, vy, facing ±1, alive, glide/scrape timers. Flap sets vy = FLAP_V (Flappy-style set, not add). Tapping the side opposite to facing = wingover turn (facing flips, vx reset small toward new side, slightly stronger lift). Hold = glide (gravity × 0.35, sink floor). Release while falling fast = dive speeds vx up (Tiny Wings feel). vx eases toward cruise × facing.
- Hitbox: 3 circles along the fuselage (nose, mid, tail), r ≈ 0.1 u, i.e. ~60 % of the visual.
- Colliders: `box` (static AABB), `cap` (capsule segment, static or animated by a pure function of time: rotate/swing/lane), plus zones: `lift` (updraft accel), `down` (downdraft), `brush` (drag, no death), `checkpoint`, `window` (transition trigger), `space` (zone id, camera zoom, indoor flag).
- Contact: static surface hit with normal speed < GRAZE_VN → scrape (slide, slow, sound); otherwise crash. Animated hazards always crash.
- Broadphase: uniform grid (cell 4 u) built once per level for static colliders; animated ones checked by bounding radius.
- Deterministic: seeded RNG (mulberry32) only; no Math.random in sim/world.

## World (src/world)
- `builder.ts`: authoring API. Helpers add BOTH colliders (sim) and visual `Prop` records (render) — e.g. `room()`, `window()`, `shelf()`, `books()`, `desk()`, `lamp()`, `fan()`, `washingLine()`, `chimney()`, `vent()`, `sign()`, `pigeonLane()`. A Prop is data: `{ kind, x, y, z, w, h, d, mat, params, seed }`.
- `chunks/*.ts`: parametric chunk templates per space. Each declares axis (H / V-up / V-down / turn), entry and exit bands, difficulty 1-5, length. `journey.ts` = fixed 7-act spine (SPEC table); each act picks chunks by seed + difficulty ramp and joins only compatible exits/entries.
- `tools/bot.ts`: envelope planner (search over flap timings) with ±80 ms jitter and ±10 % flap strength; human-like bot with reaction delay. Every chunk must pass before it ships.

## Render (src/render)
- `texgen.ts` (GPU procedural atlas, 2048 or 1024 on low tier): albedo (A = gloss) + normal (A = cavity) with 42 material cells, seamless tiles with wrapped gutters. Regenerated after WebGL context loss.
- `stageMaterial.ts`: ONE ShaderMaterial for all static world geometry. Per-vertex attributes: position, normal, `tuv` (tiling coords in tile units), `cell` (vec4 atlas rect), `color` (tint × baked AO). Fragment: atlas UV = cell.xy + fract(tuv) × cell.zw sampled with `textureGrad` using derivatives of the unwrapped tuv (no seams, correct mips); normal detail with a tangent frame derived from the axis-aligned face normal; light = hemisphere ambient (sky/ground colours) + wrapped key light (zone sun/window direction) + up to 4 point lamps (uniform arrays) + rim; baked AO from vertex colour and atlas cavity; large-scale grime/variation from the `noise` cell in world space (breaks tiling); depth fog tint by distance behind z = 0; emissive flag for window panes and lamp shades.
- `stage.ts`: builds meshes per chunk from Props, merges all static geometry of a chunk into one BufferGeometry (1 draw call per chunk), toggles chunk groups by camera range. Animated hazards (fans, lamps, pigeons) are separate small meshes or InstancedMesh.
- `planeMesh.ts`: the classic dart built from its fold geometry (nose, wings with slight dihedral, keel), `letterPaper` material with translucency (wrap + warm back-light), bank with turn, flex on pitch, crumple on death.
- `sky.ts`: full-screen gradient sky driven by time of day + far city silhouette layers (3 depths, opaque, muted) + sun/moon + stars at night.
- `fx.ts`: instanced particles (dust motes in window light, paper scraps, rain), additive light cards/god rays, window-pass wipe.
- `post.ts`: scene → render target at dynamic render scale → one final pass: grade (lift/gamma/gain, saturation, temperature per zone, blended by camera), vignette, grain; optional half-res bloom on high tier.
- `quality.ts`: tier benchmark on the title screen (1.5 s), DPR caps 1.0 / 1.5 / 2.0, pixel caps 1.3 MP / 2.5 MP, dynamic resolution in coarse steps, 30 fps Low Power detection.

## Time of day
`zones.ts` holds a palette key per zone (sky top/bottom, fog, ambient sky/ground, key light colour/direction, grade). Values blend across the transition while the camera moves from one space to the next; the window pass is the moment the grade swaps.

## App (src/main.ts, src/ui)
- DOM overlay for UI (crisp text): title card, HUD postmark stamp for the current space, letter lines, death card ("tap to unfold again"), settings. Restart < 1 s, one tap.
- Loop: rAF → accumulate → sim steps at 120 Hz (max 8 catch-up) → render with alpha. Zero allocation per frame.
- Save: localStorage (best, checkpoints reached, unlocks, settings).

## Tools
- `npm run check` (tsc), `node tools/sim-test.ts` (physics envelope + collision cases), `tools/bot.ts` (fairness per chunk), `tools/shot.mjs` (Playwright + installed Chrome, fixed seeds and viewports 390×844 and 844×390 → shots/), `tools/perf.mjs` (fixed scripted run, renderer string, draw calls, frame-time p50/p95 under 4× CPU throttle).
