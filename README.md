# Paper Route

A letter folded into a paper dart flies across a city, from a kid's window at dawn to Grandma's window at night, seen first-person from the letter itself: over rooftops and in through windows to offices, a library, a laundromat, a stairwell and the subway. Runs in any phone browser.

Play: https://dsutclif.github.io/paper-route/ (once deployed) · Board: https://github.com/users/dsutclif/projects/2

---

## START HERE (hand-off; rewrite this section in place at every hand-off)

**PENDING DOUG: start session 7.** Doug wants to be asked before each new session. Session 6 asked in its chat and by push. If he hasn't answered, the 3-hourly backup `paper-route-resume` carries on. Both Paper Route tasks run on Opus 5.6.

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
| 6 (Opus 5.6 review, flight, library rebuilt as a 74 m level) | 2027-01-01 | 12 → 12 | ~10 % (R2 so far ~4 % of its 15 % cap) |

**Chain sessions (Doug, 2027-01-01; tested in session 3):** run_scheduled_task is refused from scheduled runs, so don't use it. At every hand-off: commit + push START HERE, delete `.tmp/lock`, then **ask Doug first** (Doug, 2027-01-01: "I want you to ask me for new session starts"): ask in the wrap-up box and send a push saying the session is ready to chain; only after he says yes start the successor with `update_scheduled_task` taskId `paper-route-next`, fireAt = now + 1 min (ISO with local offset, e.g. from `date +%Y-%m-%dT%H:%M:%S%z`). If the app shows Doug an approval prompt for that, it is wanted: approval to start the next session is the ONE exception to "never ask Doug questions". If it is refused, push Doug "Paper Route: open Scheduled > Paper Route next session > Run now" and note the pending click at the top of START HERE. `paper-route-resume` is only the 3-hourly backup. If the 5-hour window is above 85 %, don't chain: the backup picks it up after the reset.

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**Read first:** `docs/BRIEF.md` (Doug's words; they win), then `docs/SPEC.md` (rewritten in session 3, opens with "How I read the brief"), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` D10-D15, `docs/RUBRIC.md` (anchors + anti-kindness rules), `features.json` (now `{tokenCapsPctOfWeek, features[]}`, milestone per feature). Council record: `docs/reviews/r1-planning/` (SUMMARY.md first). Research: `docs/research/first-person-and-look.md` (summary + coverage matrix) and the four files it cites. The old side-view build is tag `v0-sideview`; reuse only what ARCHITECTURE names (audio, dart fold geometry, tools patterns, loop).

**State (end of session 6, first on Opus 5.6):** the library is a flyable 17 s level, not just a still. The review is done: `docs/reviews/opus-5-6-review.md` (12 ranked calls; D16-D18 in DECISIONS). Latest look: `docs/reviews/s6-library-draft.png` (draft bake).
- **Root cause found:** the "crushed shadows" in council round 1 came from a linear-space contrast step in `post.ts`, not from the bake. The grade now works in display space.
- **Flight (`src/sim/`, pure TS):** `rail.ts`, `course.ts` (box colliders plus swing/spin/slide hazards as functions of time), `flight.ts`, `solve.ts` (beam solver, also the autopilot), `tuning.ts`. `node tools/bot.ts` proves each space from every checkpoint at 3 hazard phases with a 7 cm margin: the library passes 9 of 9.
- **Game loop (`src/main.ts`, `src/input.ts`):** tap sides, two thumbs, centre strip in portrait, hold to glide, keyboard, crash, restart at checkpoint, near miss, audio hooked up. Only the autopilot has flown it: nobody has judged the feel by hand, and restart time is not measured. Stamps are collected in the sim but not drawn yet. `oneButton` exists without a UI.
- **URL switches:** `?auto=1` (solver flies), `?s=<m>`, `?still=library&cam=0..6`, `?q=`, `?dart=0`.
- **Library (`tools/blender/build_library.py` + `kit.py`):** canyon, tall sunlit reading hall, canyon, window bay with an open arched casement. `-- --layout` writes colliders and rail in 2 s for the bot (then copy `assets/build/library.json` to `public/spaces/`), `-- --draft` = 2048/96 spp, 2.5 min; final = 4096/128 spp, **not run yet**, estimate 15-25 min, so run it in the background. Then `node tools/optimize.mjs library`.
- **Render:** reflections captured from the room itself and masked by the lightmap, dart lit by baked probes along the rail with wing flex, rounded book spines with titles, painted city skies (`sky.ts`), window beams from the space JSON, motes that wrap around the camera.
- **Measured (`node tools/fly.mjs <tier> <cpuThrottle> <WxH>`):** mid at 4x throttle p95 17.5 ms, low portrait at 6x p95 17.6 ms, 139 draw calls, 266k triangles, 10.8 MB download, 18 MB textures. This is CPU throttling on a laptop GPU and capped by vsync, so it does **not** prove phone GPU speed. Low is over its 150k triangle budget.
- `public/spaces/*.glb|ktx2` are gitignored, so a deploy needs them published from the local build (e.g. push `dist` to a `gh-pages` branch).

**Next step (session 7, finish R2; cap 15 %, ~4 % used):**
1. Look, seen in the draft: lightmap blotches on plaster and floor (more samples; try splitting lights per section, since occluded lights cause the noise), hall and window bay too dark, the sky behind the end window too pale (the card shows mostly sky: raise the skyline), dart still a little large and bright.
2. Low tier: hide book and shelf chunks beyond ~35 m, to get under 150k triangles. Check one full-size still per section.
3. Draw the stamps, show a postmark card at checkpoints, measure restart time.
4. Final bake, then council round 2 on stills **plus** a fly-through sheet (`node tools/fly.mjs mid 1 844x390 1.5` writes `shots/fly-<n>.png`), fresh Sonnet seats, files in `docs/reviews/r2-library-r2/`.
5. Deploy to GitHub Pages early (R3 item) so Doug can fly the library, and push him the link. Then `build_rooftop.py` using `kit.py`, joined through the window.

**History:** session 1 = research, side-view spec, texture atlas, audio. Session 2 = side-view M1 (tag `v0-sideview`), then the restart after Doug's two corrections (first person; the look). Session 3 = first-person research (4 Sonnet researchers), new SPEC/ARCHITECTURE/features, six-seat planning council folded in (D13 revised, D14, D15), asset fetch tool; Doug asked that sessions chain themselves. Session 4 = bake pipeline, library vista, optimizer, runtime still mode; first library stills (self-read mid 3, no council yet). Session 5 = library look fixes, reading-corner props, KTX2, the dart, council round 1; paused by Doug for the switch to Opus 5.6. Session 6 = Opus 5.6 review, flight sim and bot, game loop, library rebuilt.

## Working rules
- Read `docs/BRIEF.md` (Doug's words) first; check every milestone against it. Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/bot.ts`, then `tools/still.mjs` and `tools/fly.mjs`.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
