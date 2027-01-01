# Paper Route

A letter folded into a paper dart flies across a city, from a kid's window at dawn to Grandma's window at night, seen first-person from the letter itself: over rooftops and in through windows to offices, a library, a laundromat, a stairwell and the subway. Runs in any phone browser.

Play: https://dsutclif.github.io/paper-route/ · Board: https://github.com/users/dsutclif/projects/2

---

## START HERE (hand-off; rewrite this section in place at every hand-off)

**Waiting on Doug: start session 8 with Scheduled > Paper Route next session > Run now.** That click is his approval. Both Paper Route tasks run on Opus 5.6; `paper-route-resume` is the 3-hourly backup.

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

**Next session start (Doug, 2027-01-01):** at a hand-off commit + push START HERE, delete `.tmp/lock`, then tell Doug the session is ready with a push: "Paper Route: open Scheduled > Paper Route next session > Run now". His click is the approval. Do NOT call `update_scheduled_task` to set a start time and do not ask in chat as well (he had to approve three times after session 6). This overrides the "fireAt = now + 1 minute" step in the task prompt. If he doesn't click, `paper-route-resume` carries on.

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**Read first:** `docs/BRIEF.md` (Doug's words; they win), then `docs/SPEC.md` (rewritten in session 3, opens with "How I read the brief"), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md` D10-D15, `docs/RUBRIC.md` (anchors + anti-kindness rules), `features.json` (now `{tokenCapsPctOfWeek, features[]}`, milestone per feature). Council record: `docs/reviews/r1-planning/` (SUMMARY.md first). Research: `docs/research/first-person-and-look.md` (summary + coverage matrix) and the four files it cites. The old side-view build is tag `v0-sideview`; reuse only what ARCHITECTURE names (audio, dart fold geometry, tools patterns, loop).

**State (end of session 7):** the library act looks close to finished, plays from title to postmark card, and is live.
- **Look:** blotches gone (the lightmap is now filled and denoised in `lib.py`: `fill_empty`, `denoise_image`), hall and bay lit, skyline raised, clock over the far arch, framed stamp pictures, smaller dart with a shaded fold and handwriting. Builder's own read only; **no council has scored it yet**.
- **Bake:** `bash tools/space.sh <space> [--draft|--layout]` does build, bake, compress and bot proof with quiet output. Draft 2048 px = ~3 min, final 3072 px = ~9 min on CPU. **4096 cannot ship** (KTX2 encoder limit ~12 Mpix).
- **Game:** `src/main.ts` is a journey loop: title, act, postmark card, next act. `src/journey.ts` holds the 7 acts, their letter lines and `BUILT` (add a space id there to ship it). One space is resident at a time; the next one's files are fetched into the HTTP cache during flight and parsed behind the card (D19). `src/ui.ts`/`ui.css` = airmail-edged post, `src/save.ts` = localStorage, `src/render/stamps.ts` = collectable stamps.
- **Settings that work:** sound, one-thumb flying (follows `line` in the space JSON, written by `node tools/bot.ts <space> --write`), calm camera, vibration, act select (shows when 2+ acts exist). Dynamic resolution steps down on long frames (`AutoRes`).
- **Checks:** `node tools/ui-shot.mjs [size] [tier] [url]` walks title, flight, pause, crash and card. Restart measured under 10 ms after the tap. `fly.mjs`: low portrait at 6x CPU p95 17.3 ms, mid landscape at 4x p95 17.2 ms. These prove CPU only, not a phone's GPU.
- **Over budget:** low tier 228k triangles / 163 draw calls (SPEC: 150k / 80); mid 273k / 181 (300k / 150).
- **Deploy:** `bash tools/deploy.sh` builds and pushes `dist` to `gh-pages`. The live site has the final library bake. Stills: `docs/reviews/s7-library-final.png`, `s7-library-atlas.png`.
- **Bake trap:** two faces in exactly the same place bake black (this blackened the fallen atlas). Keep a 1 mm gap between touching parts.

**Next step (session 8):**
1. Council round 2 on the library: three fresh Sonnet seats (brief keeper, art director, game-feel/comfort), on stills + a fly-through sheet (`node tools/fly.mjs mid 1 844x390 1.5`), at most 250 words each, files in `docs/reviews/r2-library-r2/`. Fix only what scores under 4.
2. Draw calls: join static meshes by material in `optimize.mjs` (keep `anim_*`, `vl_*`, `sky_*` separate; the loader finds them by name) and split the hall shelf chunk so low-tier culling works.
3. Build act 1, `build_bedroom.py` (Mina's desk, out of the window, dawn rooftops: aerials, washing lines, water tanks; `sky: 'dawn'`) from `kit.py`. Layout first with `--layout` and the bot, then draft, then final. Add it to `BUILT`, deploy, push Doug the R3 milestone line.
4. Then acts in this order: office, night, street, lightwell, under.
5. Nobody has judged the flight feel by hand. Play it in the browser pane with real taps and tune `tuning.ts`.

**History:** session 1 = research, side-view spec, texture atlas, audio. Session 2 = side-view M1 (tag `v0-sideview`), then the restart after Doug's two corrections (first person; the look). Session 3 = first-person research (4 Sonnet researchers), new SPEC/ARCHITECTURE/features, six-seat planning council folded in (D13 revised, D14, D15), asset fetch tool; Doug asked that sessions chain themselves. Session 4 = bake pipeline, library vista, optimizer, runtime still mode; first library stills (self-read mid 3, no council yet). Session 5 = library look fixes, reading-corner props, KTX2, the dart, council round 1; paused by Doug for the switch to Opus 5.6. Session 6 = Opus 5.6 review, flight sim and bot, game loop, library rebuilt. Session 7 = library look finished, journey loop, postal UI, first deploy.

## Working rules
- Read `docs/BRIEF.md` (Doug's words) first; check every milestone against it. Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/bot.ts`, then `tools/still.mjs` and `tools/fly.mjs`.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
