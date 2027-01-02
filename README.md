# Paper Route

A letter folded into a paper dart flies across a city, from a kid's window at dawn to Grandma's window at night, seen first-person from the letter itself: over rooftops and in through windows to offices, a library, a laundromat, a stairwell and the subway. Runs in any phone browser.

Play: https://dsutclif.github.io/paper-route/ · Board: https://github.com/users/dsutclif/projects/2

---

## START HERE (hand-off; rewrite this section in place at every hand-off)

**Waiting on Doug (optional): start session 12 from Scheduled > Paper Route next session > Run now.** Session 11 tried to arm it at 03:28 on 2027-01-02; the app refused because nobody had the run open to approve it, and the phone push did not go out (Remote Control inactive). Otherwise the 3-hourly `paper-route-resume` picks up the work.

**Playable now:** https://dsutclif.github.io/paper-route/ (act 1, attic to rooftops, then the library act, with title, pause, settings and postmark card; `?q=low` for older phones).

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
| 7 (library look finished, journey loop + UI, first deploy) | 2027-01-01 | 13 → 13 | ~10-11 % (R2 ~5 % of its 15 % cap) |
| 8 (council round 2, batching, library rework, asset fetch) | 2027-01-01 | 14 → 14 | ~11 % (R2 ~6 % of its 15 % cap) |
| 9 (act 1 built and live, city kit, solver fix) | 2027-01-02 | 15 → 17 | ~13 % (R3 ~2 % of its 20 % cap) |
| 10 (R3 council, both acts reworked and re-baked, human-error bot) | 2027-01-02 | 17 → 17 | ~13-14 % (R3 ~3 % of its 20 % cap) |
| 11 (R3 round 2, act fixes, office built to layout) | 2027-01-02 | 18 → 19 | ~14-15 % (R3 ~4 % of its 20 % cap) |

**Next session start (Doug, 2027-01-01; replaces all earlier versions):** every session ends by bringing up one approval pane. Commit + push START HERE, delete `.tmp/lock`, send a push ("Session N ready: approve the pane"), write one line "Approving this starts session N at HH:MM", then call `update_scheduled_task` once with taskId `paper-route-next` and only `fireAt` = now + 10 minutes (ISO with local offset). That pane is the request: no separate question in chat, and no "press Run now" instructions. If he declines, stop. If it is refused because the time had passed, say so and send it once more. This overrides the "now + 1 minute" step in the task prompt. Don't chain above 85 % of the 5-hour window. `paper-route-resume` is the fallback.

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**Read first:** `docs/BRIEF.md` (Doug's words; they win), then `docs/SPEC.md` (rewritten in session 3, opens with "How I read the brief"), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` D10-D15, `docs/RUBRIC.md` (anchors + anti-kindness rules), `features.json` (now `{tokenCapsPctOfWeek, features[]}`, milestone per feature). Council record: `docs/reviews/r1-planning/` (SUMMARY.md first). Research: `docs/research/first-person-and-look.md` (summary + coverage matrix) and the four files it cites. The old side-view build is tag `v0-sideview`; reuse only what ARCHITECTURE names (audio, dart fold geometry, tools patterns, loop).

**State (end of session 11):** two acts are live (session 10 bakes): `bedroom` (act 1, 81 m, 16 s) and `library`. R3 council round 2 scored them 3.0-4.0 (`docs/reviews/r3-acts/SUMMARY.md`, last section: scores, fixes, the gap left for R6). **R3 is not passed; both look rounds are spent, so the gap is logged and the build moves on.**
- **Running at hand-off:** final bakes of both acts with the round-2 fixes, started 03:18 in session 11's background (`.tmp/logs/final2.txt` gets bedroom's bot lines, then library's; about 25 min together). If that file is still empty and no blender.exe is running, rerun `bash tools/space.sh bedroom` then `library`. They are not looked at or deployed yet.
- **Office (act 3) is written, not baked or seen:** `tools/blender/build_office.py`, 72 m, 15.6 s: post room with a wall of letters and parcels → drawing office (ceiling fan over a plan chest, a card model of the city with a stamp in the narrow street, sliding pin-up panels) → a big turning wall fan → Dad's room with Mina's drawing and paper darts → out of the window past a piano being hoisted. Layout passes the bot from all 5 checkpoints; human model 1.19 deaths per run (wall fan 0.62, panels 0.21, model 0.16). Coral with cream tips = it moves. Not in `BUILT` (`src/journey.ts`) yet.
- **New in the sim:** `air.bottom` = warm air holds the letter up over an open street. `Ink` in the office script draws pictures with numpy into textures (blueprints, Mina's drawing).
- **Act 1 now:** plank ceiling, trunk of books and paper lantern as a second attic gate, striped washing, three chimneys with a stamp in the narrow slot, rooflights, lower houses on the sun side, a furnished kitchen behind the far window. 201k triangles, 20.4 MB download, 59 MB decoded.
- **Library now:** ribbed paper globe lamps, gilt atlases, a real 3D city and photographed sky outside. 324k triangles (gate 350k), 20.8 MB, 47 MB decoded.
- **Over budget (SPEC), not fixed:** low tier draws 105 calls in act 1 (budget 80) and 269k visible triangles in the library, 192k in act 1 (budget 150k). Mid: 110 / 89 calls are fine, library 321k triangles against 300k. Frame times measured here (p95 17 ms at 4x CPU throttle) come from a PC GPU and say nothing about a phone's GPU.
- **Difficulty:** `node tools/human.ts <space> [runs] [skill] [straight]` = a late, noisy player following the widest route; prints deaths per obstacle. Act 1 0.35 deaths per run, library 0.93 (half at the first atlas). It models error, not learning or confusion: nobody has played with real thumbs yet.
- **Autopilot and one-thumb line** use `solveWide` (widest margin that still passes). `tools/bot.ts` remains the fairness proof; all starts of both acts pass.
- **UI:** act banner (place, hour, title); the hint sits on a dark slip and leaves after six taps. Portrait placement of the banner was not looked at closely.
- **Kits:** `kit.Stage` (add / dress / col / prop / area), `kit.Quads`, `kit.sheet_mesh`, `kit.paper_lantern`; `city.py` `City` (building, window, gable_roof, chimney, tank, aerial, vent, washing with (colour, stripe) pairs, puddle, bird, cat; collect, then `flush(weight, bevel)`).
- **Outdoors (D21):** `dome` in the space JSON (`src/render/dome.ts`; `tools/sky.mjs <raw> <name> [saturation]`); `dawn`, `day`, `night` skies are cut. Per space: `air`, `outside`, `grade`.
- **Tune the look without baking:** fog, dome, palette and grade live in `public/spaces/<id>.json`. Edit, `tools/still.mjs`, copy values into the build script.
- **Bake:** `bash tools/space.sh <space> [--draft|--layout]`, in the background. It runs on the CPU: act 1 final ~15 min, library final ~10 min, drafts ~5 min (a draft's SIZE GATE FAILED line is expected). Layout takes seconds and runs the bot.
- **Look at a flight:** `node tools/fly.mjs <tier> <throttle> <size> [shot every s] [space]`, then `node tools/fly-sheet.mjs <out.jpg> <n,n,..> [width] [dir]` (small sheet, cheap to read). Delete old `shots/fly-*` first. Also `node tools/ui-shot.mjs`.
- **Assets:** ids in `assets/manifest.json`. Always pass a decimate ratio. `prop(..., keep=[i])` takes pieces out of a set (not yet exercised; `pachira_aquatica_01` is two plants).
- **Traps:** no Python on this PC (node for scripted edits). Files over ~25 KB cannot go through a shell heredoc: use the Write tool. Coincident faces bake black. Strips thinner than a lightmap texel bake black. Cloth seen from a room needs `flip_normals()`. A lathe's silhouette is only as smooth as its profile. `painted_concrete` is mossy green.
- **Reading cost:** session 10 spent ~60k tokens reading whole build scripts. Read only `build_office.py` as the pattern for a new act; grep the kits.

**Next step (session 12):**
1. When the two bakes are done: one `fly.mjs` + small `fly-sheet` each, check shutters, ceiling joints, awning, library rug; then `tools/deploy.sh`.
2. Office: `bash tools/space.sh office --draft` (only after the other bakes end, they share the CPU), `node tools/still.mjs office 0,1,2,3,4,5,6,7 mid`, read as one small sheet. Check first: rotors spin the same way as their colliders (look at a blade passing the letter), drawings not mirrored, sun bars on the floor, sky and city through the windows, triangles under 350k (City windows and props are the big spenders), download under 25 MB. Fix, final bake, add 'office' to `BUILT`, deploy, send Doug the push.
3. Low tier cost: hide far city and props sooner on low (`CULL` in `main.ts` only hides `vl_*` today; merged static cells are 60 m outside the library).
4. Then night (act 7), street, lightwell, under. Copy the office script's structure.

**History:** session 1 = research, side-view spec, texture atlas, audio. Session 2 = side-view M1 (tag `v0-sideview`), then the restart after Doug's two corrections (first person; the look). Session 3 = first-person research (4 Sonnet researchers), new SPEC/ARCHITECTURE/features, six-seat planning council folded in (D13 revised, D14, D15), asset fetch tool; Doug asked that sessions chain themselves. Session 4 = bake pipeline, library vista, optimizer, runtime still mode; first library stills (self-read mid 3, no council yet). Session 5 = library look fixes, reading-corner props, KTX2, the dart, council round 1; paused by Doug for the switch to Opus 5.6. Session 6 = Opus 5.6 review, flight sim and bot, game loop, library rebuilt. Session 7 = library look finished, journey loop, postal UI, first deploy. Session 8 = council round 2, static batching, library rework, assets for the other acts. Session 9 = act 1 and the city kit, sky dome, solver fix; lost ~6 h to an unexplained pause between its first and second command. Session 10 = R3 council, both acts reworked and re-baked, human-error bot. Session 11 = R3 round 2, fixes to both acts, office written and proven in layout.

## Working rules
- Read `docs/BRIEF.md` (Doug's words) first; check every milestone against it. Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/bot.ts`, then `tools/still.mjs` and `tools/fly.mjs`.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
