# Paper Route

A letter folded into a paper dart flies across a city, from a kid's window at dawn to Grandma's window at night, seen first-person from the letter itself: over rooftops and in through windows to offices, a library, a laundromat, a stairwell and the subway. Runs in any phone browser.

Play: https://dsutclif.github.io/paper-route/ (once deployed) · Board: https://github.com/users/dsutclif/projects/2

---

## START HERE (hand-off; rewrite this section in place at every hand-off)

**For Doug (changes to what you agreed, D14):** your "2d (l/r as well as up down) 1p" is built as first-person flight along an authored route: forward is automatic like Flappy, you steer left/right and up/down by tapping the screen sides, and every act has a real sideways choice. The acts were re-cut so every act crosses a window between inside and outside; the one exception is laundromat → stairwell → subway, a single dive underground.

**Who works here:** autonomous Claude sessions. Doug is away and answered all questions on 2027-01-01. Standing yeses: download CC0 assets (Google Fonts, Poly Haven, ambientCG, Kenney) and npm packages; the resume task; connectors were turned off account-wide (turn Gmail, M365, Drive, Sheets, Calendar, Notion, Granola, Claude Docs back on when the project ends); Farthest Outpost tasks `daytime-build` and `morning-session-tidy` were paused for this project (re-enable at the end).

**Budget:** the whole project must fit in one week of Doug's Pro plan. Record weekly % at each session start and end. Stop and disable the resume task when the project total reaches 95 %. Hand off at ~250k context. Token caps per milestone (D15): R2 15 %, R3 20 %, R4 25 %, R5+R6 the rest, 5 % reserve. Sonnet for workers, Haiku for mechanical checks, Opus for design/integration.

| Session | Date | Weekly % start → end | Project total |
|---|---|---|---|
| 1 (setup, research, core) | 2027-01-01 | 2 → 4 | ~2 % |
| 2 (side-view M1, then restart) | 2027-01-01 | 6 → 7 | ~5 % |
| 3 (R1: research gap, new SPEC, planning council) | 2027-01-01 | 7 → 8 | ~6 % |
| 4 (R2 look slice: bake pipeline, library, runtime stills) | 2027-01-01 | 8 → 10 | ~8 % (R2 so far ~2 % of its 15 % cap) |

**Chain sessions (Doug, 2027-01-01; tested in session 3):** run_scheduled_task is refused from scheduled runs, so don't use it. At every hand-off: commit + push START HERE, delete `.tmp/lock`, then **ask Doug first** (Doug, 2027-01-01: "I want you to ask me for new session starts"): ask in the wrap-up box and send a push saying the session is ready to chain; only after he says yes start the successor with `update_scheduled_task` taskId `paper-route-next`, fireAt = now + 1 min (ISO with local offset, e.g. from `date +%Y-%m-%dT%H:%M:%S%z`). If the app shows Doug an approval prompt for that, it is wanted: approval to start the next session is the ONE exception to "never ask Doug questions". If it is refused, push Doug "Paper Route: open Scheduled > Paper Route next session > Run now" and note the pending click at the top of START HERE. `paper-route-resume` is only the 3-hourly backup. If the 5-hour window is above 85 %, don't chain: the backup picks it up after the reset.

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**Read first:** `docs/BRIEF.md` (Doug's words; they win), then `docs/SPEC.md` (rewritten in session 3, opens with "How I read the brief"), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` D10-D15, `docs/RUBRIC.md` (anchors + anti-kindness rules), `features.json` (now `{tokenCapsPctOfWeek, features[]}`, milestone per feature). Council record: `docs/reviews/r1-planning/` (SUMMARY.md first). Research: `docs/research/first-person-and-look.md` (summary + coverage matrix) and the four files it cites. The old side-view build is tag `v0-sideview`; reuse only what ARCHITECTURE names (audio, dart fold geometry, tools patterns, loop).

**State (end of session 4):** R2 under way. Built and committed:
- `tools/blender/lib.py` (space builder: `box`/`boxes` with real-scale box UVs, book mode with spine-atlas UVs + lean; `cones`; `cull_outside` drops exterior shell faces; Poly Haven materials with tint; bevel + weighted normal; sun/point/spot/HDRI; `lightmap_bake` = UV2 per object scaled by distance to the rail, one shared atlas, Cycles diffuse direct+indirect, normalised to p99.5 and saved as sRGB PNG with `lightmapScale`; `vertex_bake` = books baked to a 'lit' colour attribute; `export_space` = GLB + JSON with rail, OBB colliders, cams, fog, palette, all converted to three's Y-up). `smoke_bake.py` (2.2 s).
- `tools/blender/build_library.py` (`-- --draft` = 1024 px / 24 spp, ~78 s total, bake 7.4 s on CPU; no GPU device found). Room 10 x 26 x 4.6 m, inner canyon at x = ±1.55, outer runs, ~6k scripted books, obstacles (fallen atlas at y 7, book stack y 12, protruding books y 16, ladder y 19.5), 4 brass cone pendants with spot pools, wainscot, window at the far end with sun, sky card. Final mode (2048 px / 96 spp) not yet run.
- `tools/optimize.mjs <id>` (dedup, prune keepAttributes, weld, 16-bit positions, meshopt, WebP 1K, size gates). Library: 3.3 MB download, 118k tris, 39 MB decoded textures. **keepAttributes matters**: without it prune strips TEXCOORD_1 and the lightmap silently never shows (session 4 judged several stills before finding this). Built GLB/WebP are gitignored (rebuild: Blender build, then optimize); `public/spaces/*.json` is committed.
- Runtime: `src/render/{renderer,spaceLoader,post,atmosphere,bookSpines}.ts` + new `src/main.ts` (still mode `?still=library&cam=0..3&q=low|mid|high`). v0 side-view render/world/debug/main deleted (still in tag v0-sideview; v0 `src/sim` and `src/audio` kept). `tools/still.mjs <space> <cams> <tiers>` shoots `shots/still-<space>-<cam>-<tier>.png` at 844x390; `tools/sheet.mjs` makes contact sheets. One console 404 per page (probably favicon; check).
- Latest stills: `shots/sheet-library-mid.png` (gitignored; regenerate). My own read (not a council score): mid 3. Gaps: books on upper shelves fall dark while the shelf wood beside them stays bright (lightmap vs vertex bake mismatch, or low shelf UV2 density); ceiling is a flat grey-green plane; floor bake blotchy (draft quality); no sun patch on the floor and the shaft cards read as a vertical curtain (shaft direction/width in `atmosphere.ts`); books are plain boxes with no page-block colour or rounded spine; no gold glints; shelf backs flat.

**Next step (session 5, continue R2; cap 15 % of the week, ~2 % used):**
1. Fix the look gaps above in `build_library.py` / `atmosphere.ts`, then run the final bake (no `--draft`) and compare. Add the Poly Haven props (`desk_lamp_arm_01` on a reading table in a side alcove, `book_encyclopedia_set_01` as a hero set, `wooden_bookshelf_worn`) with `lib.import_gltf` into the bake. Directional normal-map patch (tech-artist change 3) in `spaceLoader.ts`.
2. KTX2: install `ktx2-encoder` (npm, pre-approved) and switch `optimize.mjs` (ETC1S colour, UASTC normals/lightmap); log decoded MB.
3. Dart: `docs/dart-fold.md` + `src/render/dart.ts` (adapt `git show v0-sideview:src/render/planeMesh.ts`), parented to the camera.
4. Full look council on the library (RUBRIC rules: fresh Sonnet seats, low + mid stills, anchors, three flaws first). Max two iterations. Then the dawn rooftop (`build_rooftop.py`) the same way, then greybox flight through the library (new `src/sim/rail.ts` etc.). Push Doug one line when R2 ships.

**History:** session 1 = research, side-view spec, texture atlas, audio. Session 2 = side-view M1 (tag `v0-sideview`), then the restart after Doug's two corrections (first person; the look). Session 3 = first-person research (4 Sonnet researchers), new SPEC/ARCHITECTURE/features, six-seat planning council folded in (D13 revised, D14, D15), asset fetch tool; Doug asked that sessions chain themselves. Session 4 = bake pipeline, library vista, optimizer, runtime still mode; first library stills (self-read mid 3, no council yet).

## Working rules
- Read `docs/BRIEF.md` (Doug's words) first; check every milestone against it. Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/sim-test.ts`, then screenshots/perf.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
