# Paper Route

A letter folded into a paper dart flies across a city, from a kid's window at dawn to Grandma's window at night, seen first-person from the letter itself: over rooftops and in through windows to offices, a library, a laundromat, a stairwell and the subway. Runs in any phone browser.

Play: https://dsutclif.github.io/paper-route/ · Board: https://github.com/users/dsutclif/projects/2

---

## START HERE (hand-off; rewrite this section in place at every hand-off)

**Waiting on Doug: start session 9 with Scheduled > Paper Route next session > Run now.** That click is his approval. Both Paper Route tasks run on Opus 5.6; `paper-route-resume` is the 3-hourly backup.

**Playable now:** https://dsutclif.github.io/paper-route/ (the library act, with title, pause, settings and postmark card; `?q=low` for older phones).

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

**Next session start (Doug, 2027-01-01; replaces all earlier versions):** every session ends by bringing up one approval pane. Commit + push START HERE, delete `.tmp/lock`, send a push ("Session N ready: approve the pane"), write one line "Approving this starts session N at HH:MM", then call `update_scheduled_task` once with taskId `paper-route-next` and only `fireAt` = now + 10 minutes (ISO with local offset). That pane is the request: no separate question in chat, and no "press Run now" instructions. If he declines, stop. If it is refused because the time had passed, say so and send it once more. This overrides the "now + 1 minute" step in the task prompt. Don't chain above 85 % of the 5-hour window. `paper-route-resume` is the fallback.

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**Read first:** `docs/BRIEF.md` (Doug's words; they win), then `docs/SPEC.md` (rewritten in session 3, opens with "How I read the brief"), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` D10-D15, `docs/RUBRIC.md` (anchors + anti-kindness rules), `features.json` (now `{tokenCapsPctOfWeek, features[]}`, milestone per feature). Council record: `docs/reviews/r1-planning/` (SUMMARY.md first). Research: `docs/research/first-person-and-look.md` (summary + coverage matrix) and the four files it cites. The old side-view build is tag `v0-sideview`; reuse only what ARCHITECTURE names (audio, dart fold geometry, tools patterns, loop).

**State (end of session 8):** the library act plays from title to postmark card and has been reworked after council round 2.
- **Council round 2:** every line scored 3.0-3.5, so none passed (`docs/reviews/r2-library-r2/SUMMARY.md`, with the fixes made and the ones left). The fixes have **not been re-scored**. Two look rounds are used up, so re-score the library at the R3 council together with act 1, not before.
- **Draw calls:** `tools/merge.mjs` (run by `optimize.mjs`) joins static meshes by material per 24 m cell and cuts `vl_*` clutter into 12 m cells. Mid went from 181 to 68 calls, low from 163 to 50. Triangles are about 292k mid / 239k low (SPEC: 300k / 150k); low is still over. Object names with `floor`, `table` or `desk` get waxed (glossier) wood.
- **Bake:** `bash tools/space.sh <space> [--draft|--layout]` builds, bakes, compresses and runs the bot. Draft ~3 min, final 3072 px ~9 min on CPU. 4096 cannot ship.
- **Game:** `src/main.ts` is the journey loop; `src/journey.ts` holds the 7 acts and `BUILT` (add a space id there to ship it). One space resident at a time (D19).
- **Checks:** `node tools/fly.mjs <tier> <throttle> <size> [shot every s] [space]`, `node tools/ui-shot.mjs`, `node tools/bot.ts`. They prove CPU only, not a phone's GPU.
- **Assets on disk:** 13 more textures and 26 more models were fetched (ids in `assets/manifest.json`): asphalt, paving, red brick, carpet, white tiles, corrugated iron, roof tiles; alarm clock, duck, ceiling fan, laptop, covered car, hydrant, fire escape, coffee cart, tea set, rocking chair. Many models are 10-85k triangles: always pass a decimate ratio. Some files are whole sets laid side by side (pachira, trash can, fire escape, postcards): import, then keep the objects you need. Dutch ship is 23 m tall: scale ~0.03 for a toy.
- **Traps:** no Python on this PC (use node for scripted edits). Coincident faces bake black: keep 1 mm gaps.

**Next step (session 9):**
1. Act 1, `tools/blender/build_bedroom.py`, `sky: 'dawn'`. Plan: ~75 m. Mina's attic bedroom (0-16 m: desk with lamp, books, ship, pinned postcards and string lights, open casement as the door), then outside over dawn rooftops (16-75 m: washing lines to go over or under, aerials, chimney pair as a gate, a water tank splitting left/right, a skylight gable) ending at a far window ledge. Copy the structure of `build_library.py` (col / add / dress / prop / skyfill helpers; move the shared ones into `kit.py` first). Put the roof, parapet, chimney, tank and facade builders in a new `city.py`: street, lightwell, night and the library window view all reuse them.
   Order: `--layout` until the bot passes, `--draft`, look, final. Add to `BUILT`, deploy, push Doug the R3 line.
2. Three-seat council on act 1 + library together.
3. Then office, night, street, lightwell, under.
4. Nobody has judged the flight feel by hand. Play it in the browser pane with real taps and tune `tuning.ts`.
5. Small: the dart glows white as it leaves through the window (probe light too strong there).

**History:** session 1 = research, side-view spec, texture atlas, audio. Session 2 = side-view M1 (tag `v0-sideview`), then the restart after Doug's two corrections (first person; the look). Session 3 = first-person research (4 Sonnet researchers), new SPEC/ARCHITECTURE/features, six-seat planning council folded in (D13 revised, D14, D15), asset fetch tool; Doug asked that sessions chain themselves. Session 4 = bake pipeline, library vista, optimizer, runtime still mode; first library stills (self-read mid 3, no council yet). Session 5 = library look fixes, reading-corner props, KTX2, the dart, council round 1; paused by Doug for the switch to Opus 5.6. Session 6 = Opus 5.6 review, flight sim and bot, game loop, library rebuilt. Session 7 = library look finished, journey loop, postal UI, first deploy. Session 8 = council round 2, static batching, library rework, assets for the other acts.

## Working rules
- Read `docs/BRIEF.md` (Doug's words) first; check every milestone against it. Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/bot.ts`, then `tools/still.mjs` and `tools/fly.mjs`.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
