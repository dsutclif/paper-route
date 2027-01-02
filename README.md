# Paper Route

A letter folded into a paper dart flies across a city, from a kid's window at dawn to Grandma's window at night, seen first-person from the letter itself: over rooftops and in through windows to offices, a library, a laundromat, a stairwell and the subway. Runs in any phone browser.

Play: https://dsutclif.github.io/paper-route/ · Board: https://github.com/users/dsutclif/projects/2

---

## START HERE (hand-off; rewrite this section in place at every hand-off)

**Waiting on Doug: approve the pane that starts session 10** (session 9 opened it as it ended). Both Paper Route tasks run on Opus 5.6; `paper-route-resume` is the 3-hourly backup.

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

**Next session start (Doug, 2027-01-01; replaces all earlier versions):** every session ends by bringing up one approval pane. Commit + push START HERE, delete `.tmp/lock`, send a push ("Session N ready: approve the pane"), write one line "Approving this starts session N at HH:MM", then call `update_scheduled_task` once with taskId `paper-route-next` and only `fireAt` = now + 10 minutes (ISO with local offset). That pane is the request: no separate question in chat, and no "press Run now" instructions. If he declines, stop. If it is refused because the time had passed, say so and send it once more. This overrides the "now + 1 minute" step in the task prompt. Don't chain above 85 % of the 5-hour window. `paper-route-resume` is the fallback.

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**Read first:** `docs/BRIEF.md` (Doug's words; they win), then `docs/SPEC.md` (rewritten in session 3, opens with "How I read the brief"), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` D10-D15, `docs/RUBRIC.md` (anchors + anti-kindness rules), `features.json` (now `{tokenCapsPctOfWeek, features[]}`, milestone per feature). Council record: `docs/reviews/r1-planning/` (SUMMARY.md first). Research: `docs/research/first-person-and-look.md` (summary + coverage matrix) and the four files it cites. The old side-view build is tag `v0-sideview`; reuse only what ARCHITECTURE names (audio, dart fold geometry, tools patterns, loop).

**State (end of session 9):** two acts are live: `bedroom` (act 1, 81 m, 16 s) and `library`. Neither has been scored in its current form. R3 is **not** passed yet.
- **Act 1:** `tools/blender/build_bedroom.py`. Attic, hanging ship, open casement, washing line, chimney gate, aerials, tiled ridge with a cat, water tank, lit far window. 173k triangles, 19.8 MB download, 57 MB decoded, 118 calls mid / 102 low (library 69: act 1 is high because of props).
- **Kits for the coming acts:** `kit.Stage` (add / dress / col / prop / area), `kit.Quads`, `kit.sheet_mesh`; `city.py` `City` (building, window, gable_roof, chimney, tank, aerial, vent, washing, puddle, bird, cat; collect, then `flush(weight, bevel)`). The library still has its own copies of the helpers.
- **Outdoors (D21):** `dome` in the space JSON = photographed CC0 sky + painted skyline (`src/render/dome.ts`; `tools/sky.mjs <raw> <name> [saturation]`). `day` and `night` skies are already cut in `public/sky`. Also per space: `air` (headwind in place of invisible walls), `outside` (sound), `grade`.
- **Tune the look without baking:** fog, dome, palette and grade live in `public/spaces/<id>.json`. Edit, run `tools/still.mjs`, then `tools/stills-sheet.mjs <space> <cams> <tier>`; copy the values into the build script.
- **Solver bug fixed:** routes that grazed the padded hitbox were counted as proof, though the real hitbox would miss that nudge (the autopilot crashed in act 1). Such routes are now rejected; both acts pass again, 21 of 21 starts. After any course change run `tools/fly.mjs` as well as the bot.
- **Bake:** `bash tools/space.sh <space> [--draft|--layout]`. Act 1: draft ~7 min (WebP textures, so its SIZE GATE FAILED line is expected), final ~20 min. Run it in the background. 4096 cannot ship.
- **Checks:** `node tools/fly.mjs <tier> <throttle> <size> [shot every s] [space]`, `node tools/ui-shot.mjs`, `node tools/bot.ts`. They prove CPU only, not a phone's GPU.
- **Assets:** ids in `assets/manifest.json`. Many models are 10-85k triangles: always pass a decimate ratio. Some files are sets laid side by side: `prop(..., keep=[i])` (not yet exercised).
- **Traps:** no Python on this PC (use node for scripted edits). Coincident faces bake black: keep 1 mm gaps. Strips thinner than a lightmap texel bake black: raise their weight or `dress` them. `painted_concrete` is mossy green.

**Next step (session 10):**
1. Three-seat council (brief keeper, art director, game feel; Sonnet) on act 1 + library together: fresh `fly.mjs` shots on mid and low. Save in `docs/reviews/r3-acts/`.
2. Builder's own list for act 1, to fix with the council's findings in one bake: curtains by the attic window bake black; washing is plain (stripes, more light through it); attic plaster blotchy; gate the first obstacle harder than "fly straight"; draw calls under 100.
3. Play both acts by hand in the browser pane with real taps and tune `tuning.ts`. Nobody has judged the feel yet. Not done in session 9.
4. If R3 passes, flip its features, send Doug the R3 push, then office (act 3), night, street, lightwell, under.

**History:** session 1 = research, side-view spec, texture atlas, audio. Session 2 = side-view M1 (tag `v0-sideview`), then the restart after Doug's two corrections (first person; the look). Session 3 = first-person research (4 Sonnet researchers), new SPEC/ARCHITECTURE/features, six-seat planning council folded in (D13 revised, D14, D15), asset fetch tool; Doug asked that sessions chain themselves. Session 4 = bake pipeline, library vista, optimizer, runtime still mode; first library stills (self-read mid 3, no council yet). Session 5 = library look fixes, reading-corner props, KTX2, the dart, council round 1; paused by Doug for the switch to Opus 5.6. Session 6 = Opus 5.6 review, flight sim and bot, game loop, library rebuilt. Session 7 = library look finished, journey loop, postal UI, first deploy. Session 8 = council round 2, static batching, library rework, assets for the other acts. Session 9 = act 1 and the city kit, sky dome, solver fix; lost ~6 h to an unexplained pause between its first and second command.

## Working rules
- Read `docs/BRIEF.md` (Doug's words) first; check every milestone against it. Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/bot.ts`, then `tools/still.mjs` and `tools/fly.mjs`.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
