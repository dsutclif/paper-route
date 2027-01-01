# Paper Route

A letter folded into a paper dart flies across a city, from a kid's window at dawn to Grandma's window at night, seen first-person from the letter itself: over rooftops and in through windows to offices, a library, a laundromat, a stairwell and the subway. Runs in any phone browser.

Play: https://dsutclif.github.io/paper-route/ (once deployed) · Board: https://github.com/users/dsutclif/projects/2

---

## START HERE (hand-off; rewrite this section in place at every hand-off)

**Who works here:** autonomous Claude sessions, resumed by the local scheduled task `paper-route-resume` (every 3 h). Doug is away and answered all questions on 2027-01-01. Standing yeses: download CC0 assets (Google Fonts, Poly Haven, ambientCG, Kenney) and npm packages; the resume task; connectors were turned off account-wide (turn Gmail, M365, Drive, Sheets, Calendar, Notion, Granola, Claude Docs back on when the project ends); Farthest Outpost tasks `daytime-build` and `morning-session-tidy` were paused for this project (re-enable at the end).

**Budget:** the whole project must fit in one week of Doug's Pro plan. Ledger below: record weekly % at each session start/end. Stop and disable the resume task when the project total reaches 95%. Hand off at ~250k context. Sonnet for workers, Haiku for mechanical checks, Opus only for design/integration.

| Session | Date | Weekly % start → end | Project total |
|---|---|---|---|
| 1 (setup, research, core) | 2027-01-01 | 2 → 4 (+ two Sonnet workers still running) | ~2 % |
| 2 (side-view M1, then restart) | 2027-01-01 | 6 → 7 | ~5 % |

**Chain sessions (Doug, 2027-01-01, session 3):** don't rely on the 3-hourly `paper-route-resume` schedule to start the next session. At every hand-off: commit + push START HERE, delete `.tmp/lock`, then start the successor at once (`start_session` if the session has it; otherwise `run_scheduled_task paper-route-resume`). If that is refused or needs approval, send Doug a push saying exactly what to click ("Paper Route: open Scheduled > Paper Route resume > Run now"). The schedule stays only as a fallback. If the 5-hour window is above 85 %, don't chain: the schedule picks it up after the reset.

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**RESTART (2027-01-01, session 2): the side-view build is superseded. Read `docs/BRIEF.md` first (Doug's words, verbatim; they win over every other doc), then DECISIONS D10.** Doug pointed out two misses: (1) he asked for a **1p = first-person** game (he flies *as* the letter, steering left/right and up/down through a 3D city), and session 1 built a side-scroller; (2) the look is "miles away from AAA… less textural than South Park paper cutouts". The old build is tagged `v0-sideview`. SPEC.md and ARCHITECTURE.md carry a SUPERSEDED banner and must be rewritten. features.json describes the old game: rewrite it too (keep the ids that still apply).

**Corrections that must hold from now on:**
1. **First-person view.** The camera is the letter's nose (the dart tip may just show). Flight is forward through 3D spaces: rooftops, in through windows, through an office, a library, a laundromat, a stairwell, the subway, and out to Grandma's window. Flappy feel: gravity, a tap lifts; tapping the left/right half steers that way; hold = glide. Exact feel numbers go in the new SPEC.
2. **Look first, proven on stills before any gameplay.** Build a look slice first: one first-person indoor vista (office or library, warm window light) and one outdoor vista (dawn rooftops into the street). Fresh Sonnet council seats score them with RUBRIC lines 2-3 (material richness, lighting and mood), plus calibration images: one known-good commercial stylized first-person shot described in words, one known-bad flat-box shot (use `v0-sideview` shots). Nothing else gets built until both stills score ≥ 4.
3. **Use the research's own look recommendations (dropped last time):** CC0 scanned PBR textures (Poly Haven, ambientCG; downloads pre-approved) compressed to KTX2. Models: Kenney CC0 kits plus Blender-by-script hero props (Blender 5.2 is installed) with baked lightmaps/AO, exported as glTF with meshopt/Draco. HDRI image-based lighting (Poly Haven). Real-time shadows on mid/high tiers. Also GTAO/SSAO, bloom, AgX/ACES tone mapping, fog and light shafts, a colour grade per space, instancing and LOD, and spaces streamed as chunks. The 3 MB first-load cap and D4 (everything procedural) are dropped: quality first, with compression, streaming and quality tiers keeping it smooth on most phones. The procedural atlas survives only as a detail/grime layer if it helps.
4. **Research gap to fill first** (`docs/research/first-person-and-look.md`; parallel Sonnet researchers with lean briefs): first-person flying/runner games and how they keep obstacles readable at speed on phones; paper-plane first-person games; which web 3D showcase projects read as beautiful and exactly how they get it (asset pipeline, lighting, post); mobile GPU cost of each technique in point 3, and tier settings.
5. **Process fixes:** the new plan/spec opens with "How I read the brief", quoting BRIEF.md line by line. Every milestone closes with a check against BRIEF.md. Send Doug a one-line push when each milestone ships (scheduled task rule; session 2 forgot it for M1). Deploy to GitHub Pages at the first playable milestone, not the last, and push Doug the link. Any change to what Doug agreed (as D4 was) goes at the top of START HERE and in that milestone's push.

6. **Planning council before anything is frozen** (Doug asked "are you using the right perspectives?"; the answer was no). The old panel only judged finished builds, and both misses happened in planning. R1 runs a planning council on the draft SPEC/ARCHITECTURE *before* committing them: fresh Sonnet seats, each with a lean brief and BRIEF.md attached, each scoring alone, then one challenge round on disagreements only. The seats are:
   - **Brief keeper:** checks every plan line and decision against BRIEF.md word by word and lists anything missing, reinterpreted or contradicted. It can veto; every milestone review includes it.
   - **Technical artist / real-time rendering lead:** the asset pipeline, lighting and post effects, and whether the plan can reach the look bar on phones.
   - **First-person level designer:** obstacle readability at speed, sightlines, windows as frames and payoffs, pacing.
   - **Motion comfort and accessibility:** FOV, camera roll, speed effects, nausea risk, a comfort option, one-thumb reach.
   - **Pre-mortem red team:** "a week from now Doug is unhappy: why?"
   - **Showcase scout:** finds 3-5 web 3D projects that the press calls beautiful and turns them into concrete look targets, described in words.
   The build reviews keep the old seats (art director, game feel, mobile perf, first-time player) and add the brief keeper and motion comfort seats. Update docs/RUBRIC.md with these seats and a "brief fidelity" line (must be ≥ 4).

**Reusable from v0** (keep the files, adapt them): `src/audio/*` (procedural audio, zones, events; SPEED_REF to retune), the story spine (7 acts, dawn→night, letter lines, postmarks), `docs/RUBRIC.md` + the council process, the fixed-step loop and input buffer ideas in `src/main.ts` / `src/sim/tuning.ts`, the tool patterns (`tools/shot.mjs`, `tools/sheet.mjs` contact sheets, `tools/smoke.mjs`), and the dart fold geometry in `src/render/planeMesh.ts`. Drop: side-view sim/collision, camera, builder, stage, chunk.

**New milestones:** R1 research gap + new SPEC/ARCHITECTURE/features.json (Opus) → R2 look slice, council ≥ 4 on both stills → R3 first playable (one outdoor + one indoor space, first-person flight, phone-smooth), deployed to Pages, push Doug the link → R4 all seven acts + bots → R5 UI, story, audio, modes → R6 perf tiers, polish, final council.

**Next step (session 3, fresh, Opus):** read BRIEF.md → this section → D10. Then R1: run the research gap with 3-4 Sonnet researchers, draft the new SPEC.md ("How I read the brief" first), ARCHITECTURE.md and features.json, run the planning council (point 6) and fold in its findings, commit, then start R2. Doug said on 2027-01-01 "you are alone again till you are done": no questions to him; decide from BRIEF.md, record decisions, push him at milestones. Don't ask Doug: the reading of "1p" and the look bar are settled in BRIEF.md.

**History:** session 1 = research, side-view spec, texture atlas, audio. Session 2 = side-view M1 (playable, tag `v0-sideview`), then this restart.

## Working rules
- Read `docs/BRIEF.md` (Doug's words) first; check every milestone against it. Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/sim-test.ts`, then screenshots/perf.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
