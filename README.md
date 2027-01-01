# Paper Route

A letter folded into a paper dart flies across a city, from a kid's window at dawn to Grandma's window at night, seen first-person from the letter itself: over rooftops and in through windows to offices, a library, a laundromat, a stairwell and the subway. Runs in any phone browser.

Play: https://dsutclif.github.io/paper-route/ (once deployed) · Board: https://github.com/users/dsutclif/projects/2

---

## START HERE (hand-off; rewrite this section in place at every hand-off)

**PAUSED by Doug (2027-01-01, end of session 5):** Doug asked for a pause so he can switch to Opus 5.6, which will review this work and carry on. Session 5 did not chain; Doug then asked for the next session to start at once on Opus 5.6, opening with the 5.6 review (Next step 0). The 3-hourly backup `paper-route-resume` stays on (Doug), and both `paper-route-resume` and `paper-route-next` now run on Opus 5.6 (`claude-opus-5-6`).

**For Doug (changes to what you agreed, D14):** your "2d (l/r as well as up down) 1p" is built as first-person flight along an authored route: forward is automatic like Flappy, you steer left/right and up/down by tapping the screen sides, and every act has a real sideways choice. The acts were re-cut so every act crosses a window between inside and outside; the one exception is laundromat → stairwell → subway, a single dive underground.

**Who works here:** autonomous Claude sessions. Doug is away and answered all questions on 2027-01-01. Standing yeses: download CC0 assets (Google Fonts, Poly Haven, ambientCG, Kenney) and npm packages; the resume task; connectors were turned off account-wide (turn Gmail, M365, Drive, Sheets, Calendar, Notion, Granola, Claude Docs back on when the project ends); Farthest Outpost tasks `daytime-build` and `morning-session-tidy` were paused for this project (re-enable at the end).

**Budget:** the whole project must fit in one week of Doug's Pro plan. Record weekly % at each session start and end. Stop and disable the resume task when the project total reaches 95 %. Hand off at ~250k context. Token caps per milestone (D15): R2 15 %, R3 20 %, R4 25 %, R5+R6 the rest, 5 % reserve. Sonnet for workers, Haiku for mechanical checks, Opus for design/integration.

| Session | Date | Weekly % start → end | Project total |
|---|---|---|---|
| 1 (setup, research, core) | 2027-01-01 | 2 → 4 | ~2 % |
| 2 (side-view M1, then restart) | 2027-01-01 | 6 → 7 | ~5 % |
| 3 (R1: research gap, new SPEC, planning council) | 2027-01-01 | 7 → 8 | ~6 % |
| 4 (R2 look slice: bake pipeline, library, runtime stills) | 2027-01-01 | 8 → 10 | ~8 % (R2 so far ~2 % of its 15 % cap) |
| 5 (R2: library look fixes, props, KTX2, dart, council round 1) | 2027-01-01 | 10 → 11 | ~9 % (R2 so far ~3 % of its 15 % cap) |

**Chain sessions (Doug, 2027-01-01; tested in session 3):** run_scheduled_task is refused from scheduled runs, so don't use it. At every hand-off: commit + push START HERE, delete `.tmp/lock`, then **ask Doug first** (Doug, 2027-01-01: "I want you to ask me for new session starts"): ask in the wrap-up box and send a push saying the session is ready to chain; only after he says yes start the successor with `update_scheduled_task` taskId `paper-route-next`, fireAt = now + 1 min (ISO with local offset, e.g. from `date +%Y-%m-%dT%H:%M:%S%z`). If the app shows Doug an approval prompt for that, it is wanted: approval to start the next session is the ONE exception to "never ask Doug questions". If it is refused, push Doug "Paper Route: open Scheduled > Paper Route next session > Run now" and note the pending click at the top of START HERE. `paper-route-resume` is only the 3-hourly backup. If the 5-hour window is above 85 %, don't chain: the backup picks it up after the reset.

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**Read first:** `docs/BRIEF.md` (Doug's words; they win), then `docs/SPEC.md` (rewritten in session 3, opens with "How I read the brief"), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` D10-D15, `docs/RUBRIC.md` (anchors + anti-kindness rules), `features.json` (now `{tokenCapsPctOfWeek, features[]}`, milestone per feature). Council record: `docs/reviews/r1-planning/` (SUMMARY.md first). Research: `docs/research/first-person-and-look.md` (summary + coverage matrix) and the four files it cites. The old side-view build is tag `v0-sideview`; reuse only what ARCHITECTURE names (audio, dart fold geometry, tools patterns, loop).

**State (end of session 5):** R2 under way. The library look is through council round 1 of 2. Everything is committed and pushed to main.
- Session 4 built: the Blender bake pipeline (`tools/blender/lib.py`, `build_library.py`: `-- --draft` = 1024/24 spp, ~80 s; final = 2048/96 spp, ~190 s with a 110 s bake), `tools/optimize.mjs`, the runtime still mode (`?still=library&cam=0..4&q=low|mid|high[&dart=0]`), `tools/still.mjs` and `tools/sheet.mjs`. Built GLB and KTX2 files are gitignored. To rebuild: Blender build, then `node tools/optimize.mjs library`.
- Session 5 added:
  - **Lightmap texel share per object** (`o['lm_weight']`): floor x2.2, rug x1.6, the outer shelf runs and canyon backs (new `shelves_back`) x0.4. The floor had been a tiny island.
  - **Books:** the vertex bake lights each face by its brightest corner. Corners inside a shelf bay bake black.
  - **Runtime** (`spaceLoader.ts`): the room env is specular only on baked surfaces (its diffuse term had lifted the shelves above the books), plus the **directional normal-map relief** (tech-artist change 3: baked light scaled by perturbed-vs-flat normal against `keyDir`, 50 %, clamped 0.6-1.5).
  - **Look:** dark boarded-oak coffered ceiling, darker floor tint, oxblood/bottle-green runner rug, pendant spill 30 W, and the window shaft rebuilt as four sloped cards across the window width (not a vertical curtain).
  - **Reading corner** at the far end (cam 4): a scripted oak table, Poly Haven `desk_lamp_arm_01` (decimated 0.4) with its own point light, and `book_encyclopedia_set_01` (decimated 0.2). `lib.import_gltf` now puts multi-root imports under one pivot; before, all 20 books landed on one spot. `wooden_bookshelf_worn` was tried and dropped: it read as an empty dark box.
  - **KTX2:** `optimize.mjs` uses `ktx2-encoder` (ETC1S colour, UASTC normals and lightmap; `--webp` keeps the old path). Runtime `KTX2Loader` with `public/basis/`. Library: 9.3 MB download, 142k tris, **25 MB decoded textures** (was 84).
  - **Dart:** `src/render/dart.ts` (classic dart from letter-sheet folds, flat crease shading, paper texture with ghosted handwriting, camera-mounted, per-space tint) and `docs/dart-fold.md`.
  - Empty favicon, so the pages have no console errors. `still.mjs` logs HTTP errors.
  - Features passed with evidence: `optimize`, `ktx2`, `atmosphere`.
- **Council round 1:** `docs/reviews/r2-library/SUMMARY.md` (read it first) and the six seat files. Panel: readability 2.5, material 3.0-3.5, lighting 3.0-3.5, performance 3.0 (unmeasured), brief 3.0, comfort 3.0. Anchors were ranked correctly and there was no veto.

**Next step (session 6, continue R2; cap 15 % of the week, ~3 % used):**
0. **First, the Opus 5.6 review (Doug, 2027-01-01).** Doug switched the project to Opus 5.6 and wants a 5.6-grade product. Before building, review where a stronger model would do better than the 5.5 sessions did, including on work already marked done: the reading of the brief and `docs/SPEC.md`/`DECISIONS.md`, the research in `docs/research`, the bake pipeline (`tools/blender/lib.py`, `build_library.py`), the runtime shaders (`src/render/*`), `optimize.mjs`, the dart (`dart.ts`, `docs/dart-fold.md`), the council method (`docs/RUBRIC.md`, `docs/reviews/`) and `features.json` evidence. Judge from the code, docs and fresh stills. Don't re-derive what is sound. Write `docs/reviews/opus-5-6-review.md`: a ranked list of what to redo or raise, each with its cost, why it lifts a rubric line, and a keep / redo / drop call. Fold the top items into the plan below (record any design change in DECISIONS). Keep it lean: Grep and Read with offset/limit, and stills at phone size. Then go on.
1. **Iteration 1**, fixes 1-5 from the council summary in order: (1) dart about 60 % size, dimmer, lit and shadow sides with a rim, contact shadow, back-lit translucency; (2) window: cap the sky-card emissive so the mullions read, bounce-lift the wall around it, mullion-barred shaft cards; (3) cool fill in the bake plus a green shadow split-tone in the LUT (`post.ts`); (4) shared hazard language (warm edge at least 3:1, cream page edges, pool or contact shadow, atlas at least 1.5 m), and dim the outer shelf walls; (5) worn edge rims, two floor plank tones, clutter every metre. Then (6) measure p95, draw calls and tris on mid with 4x throttle, and cut mid MSAA or the half-float target if they cost 30-40 %.
2. Final bake, stills (`node tools/still.mjs library 0,1,2,3,4 low,mid`, then sheets), and **council round 2**: the same brief (`docs/reviews/r2-library/BRIEF-FOR-SEATS.md`), fresh seats, files in `docs/reviews/r2-library-r2/`. That is the last library iteration.
3. Then the dawn rooftop (`build_rooftop.py`) the same way, then greybox flight through the library (`src/sim/rail.ts` etc.). Push Doug one line when R2 ships.

**History:** session 1 = research, side-view spec, texture atlas, audio. Session 2 = side-view M1 (tag `v0-sideview`), then the restart after Doug's two corrections (first person; the look). Session 3 = first-person research (4 Sonnet researchers), new SPEC/ARCHITECTURE/features, six-seat planning council folded in (D13 revised, D14, D15), asset fetch tool; Doug asked that sessions chain themselves. Session 4 = bake pipeline, library vista, optimizer, runtime still mode; first library stills (self-read mid 3, no council yet). Session 5 = library look fixes, reading-corner props, KTX2, the dart, council round 1; paused by Doug for the switch to Opus 5.6.

## Working rules
- Read `docs/BRIEF.md` (Doug's words) first; check every milestone against it. Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/sim-test.ts`, then screenshots/perf.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
