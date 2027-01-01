# Architecture (first-person restart, session 3, 2027-01-01; change only with a DECISIONS entry)

## Scale
- **1 unit = 1 metre, real scale.** The dart is 0.28 m long, 0.15 m half-span. Rooms are real: ceiling 2.8 m, desk 0.75 m, shelf bay 0.9 m wide, book 0.2-0.3 m tall, window 1.2 x 1.4 m. The tiny letter in a real-sized city is the point of view.

## Route rail and flight (src/sim, pure TS, runs in Node for bots)
- `rail.ts`: a space's rail = Catmull-Rom spline of control points (from the space's JSON), arc-length parametrised; gives position and a parallel-transported frame (forward, right, up) at distance s. Corridor bounds per segment (half-width, floor, ceiling).
- `plane.ts`: state = s (distance along rail), x/y offset, vx/vy, alive, glide/scrape timers. `step(state, cmd, space, t)` at fixed 120 Hz; render interpolates. Numbers in `tuning.ts` (SPEC flight model).
- `collide.ts`: hitbox sphere in world space vs colliders: oriented boxes, capsules, and animated colliders given by pure functions of time (fan blades, swinging lamp, train). Colliders are exported from Blender (custom property `collider` on simple proxy objects) into the space JSON. Broadphase: colliders bucketed by rail distance (1 m bins).
- Contact: static hit at shallow angle → scrape; otherwise crash. Zones: `lift`, `down`, `brush`.
- Deterministic; seeded RNG only. Daily Route seeds hazard phases.
- `tools/bot.ts`: envelope search over tap timing/side with ±80 ms jitter and ±10 % impulse; every segment must pass.

## Spaces (assets/, tools/blender/)
- One **space** = one GLB (visual, baked) + one JSON (rail, colliders, zones, checkpoints, palette key, hazard animation params). A space is a whole act or half an act (~40-70 s of flight).
- Built by `tools/blender/build_<space>.py` (run headless: `blender -b -P`): imports CC0 textures/models from `assets/raw/` (gitignored, fetched by `tools/fetch-assets.mjs` from the Poly Haven / ambientCG APIs with `assets/manifest.json`), scripts the shell and hero props (bevel modifiers, trim), creates UV2 per object, **bakes a lightmap atlas + AO in Cycles**, exports GLB and the collider JSON.
- `tools/optimize.mjs`: gltf-transform → dedup, prune, weld, meshopt, resize (2K shell / 1K props), WebP textures (D13), into `public/spaces/<id>.glb`.
- Animated hazards are separate nodes (named `anim_*`), not baked into static light; they get AO-only bakes and a live light if needed.

## Render (src/render)
- `renderer.ts`: `WebGLRenderer` (WebGL2), AgX tone mapping via the post pass, sRGB output, DPR by tier.
- `spaceLoader.ts`: GLTFLoader + MeshoptDecoder; wires the lightmap (`lightMap`, `texture.channel = 1`) and AO into `MeshStandardMaterial`; sets `envMap` from a per-space 1K HDRI (PMREM) at low intensity for specular only; `renderer.compileAsync` before the space is entered; disposes old spaces.
- `atmosphere.ts`: FogExp2 per space (colour from palette), light-shaft cards (additive, depth-faded), instanced dust motes, window glow sprites.
- `dart.ts` (from v0 `planeMesh.ts`): the classic dart from its fold geometry, paper material with crease normals and back-lit translucency, parented to the camera so its rear wings show at the bottom of the frame.
- `camera.ts`: first-person at the dart's nose; frame from the rail + offset; bank/pitch from velocity (capped, reduce-motion aware); FOV rule from SPEC.
- `post.ts`: pmndrs `postprocessing` EffectComposer with ONE merged EffectPass: tone mapping (AgX), LUT per space (blend at transitions), bloom (mipmap, threshold on windows/lamps), vignette, noise. High tier adds N8AO. Low tier: tone map + LUT only.
- `quality.ts`: tier pick = GPU string hint + a 1.5 s benchmark on the title screen; DPR caps 1.0 / 1.5 / 2.0; dynamic resolution in coarse steps; auto step-down remembered in localStorage.

## Journey and streaming (src/world)
- `journey.ts`: ordered list of spaces (7 acts, SPEC table), each with its story line, postmark and palette.
- `stream.ts`: keeps current + next space resident; loads the next when the current begins; transition through a window = rail of the current space ends inside the window frame, the next space's rail starts there (shared world transform), so there is no cut.
- Checkpoints: every window; restart fades in < 1 s at the last checkpoint with the same space resident.

## App (src/main.ts, src/ui, src/audio)
- Loop: rAF → accumulate → sim at 120 Hz (max 8 catch-up) → render with alpha. Zero allocations per frame.
- Input: pointer events split by screen side (thirds in portrait: left / centre=straight / right), 100 ms buffer; keyboard; optional tilt (DeviceOrientation, permission on iOS asked from a settings tap).
- UI: DOM paper cards, handwriting font (Google Fonts, CC/OFL), stamps. Audio: v0 `src/audio/*` retuned.

## Tools
- `tools/shot.mjs` (Playwright screenshots at phone sizes, `?still=<space>&cam=<n>` look-test mode), `tools/sheet.mjs` (contact sheets), `tools/smoke.mjs` (5 s run, no console errors, heap flat), `tools/perf.mjs` (frame times, draw calls, memory from `renderer.info` at 4x CPU throttle), `tools/bot.ts`.
- The dev page accepts `?still=<space>&cam=<n>`: loads one space, places the camera at a named viewpoint from the space JSON, renders the still for councils.
