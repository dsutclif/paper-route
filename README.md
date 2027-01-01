# Paper Route

A letter folded into a paper dart flies across a city, from a kid's window at dawn to Grandma's window at night. One-thumb flight through a cutaway city of rooftops, offices, libraries, laundromats, stairwells and the subway. Runs in any phone browser.

Play: https://dsutclif.github.io/paper-route/ (once deployed) · Board: https://github.com/users/dsutclif/projects/2

---

## START HERE (hand-off; rewrite this section in place at every hand-off)

**Who works here:** autonomous Claude sessions, resumed by the local scheduled task `paper-route-resume` (every 3 h). Doug is away and answered all questions on 2027-01-01. Standing yeses: download CC0 assets (Google Fonts, Poly Haven, ambientCG, Kenney) and npm packages; the resume task; connectors were turned off account-wide (turn Gmail, M365, Drive, Sheets, Calendar, Notion, Granola, Claude Docs back on when the project ends); Farthest Outpost tasks `daytime-build` and `morning-session-tidy` were paused for this project (re-enable at the end).

**Budget:** the whole project must fit in one week of Doug's Pro plan. Ledger below: record weekly % at each session start/end. Stop and disable the resume task when the project total reaches 95%. Hand off at ~250k context. Sonnet for workers, Haiku for mechanical checks, Opus only for design/integration.

| Session | Date | Weekly % start → end | Project total |
|---|---|---|---|
| 1 (setup, research, core) | 2027-01-01 | 2 → 4 (+ two Sonnet workers still running) | ~2 % |

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**State (end of session 1, 2027-01-01):** research done (`docs/research/`), spec (`docs/SPEC.md`), decisions (`docs/DECISIONS.md`), rubric (`docs/RUBRIC.md`), feature list (`features.json`), full engine design (`docs/ARCHITECTURE.md`: read it, it is the build plan). Code: `src/types.ts`, `src/sim/` (tuning, level data + grid + animated capsules + RNG, plane physics with flap/turn/glide/dive, graze-vs-crash collision, events); `node tools/sim-test.ts` passes. Two Sonnet workers built, in the same folder, `src/render/texgen.ts` + `src/debug/atlas.ts` + `debug-atlas.html` + `tools/shot-atlas.mjs` (GPU procedural texture atlas, 42 materials) and `src/audio/*` + `debug-audio.html` + `tools/audio-check.mjs` (procedural WebAudio). Both are committed. Audio passes its offline level checks (not yet heard by anyone; wind SPEED_REF=14 in src/audio/engine.ts). Atlas: all 42 cells seamless, but cold generation is ~1.8 s (shader compile; per-cell draw <15 ms): hide it behind the title screen and use KHR_parallel_shader_compile. High mips bleed across cells: clamp LOD in the stage shader (max ~4). Weakest cells to improve later: wallpaperDamask, woodPanel, woodDark, the three plasters (too cloudy), glass. Proof shots: shots/atlas.png, shots/tiling*.png (node tools/shot-atlas.mjs regenerates them).

**Next step:** M1 per ARCHITECTURE.md: `src/main.ts` + `index.html` (loop at 120 Hz with interpolation, pointer input: screen halves + hold + 100 ms buffer, keyboard), `src/render/stageMaterial.ts`, `src/render/stage.ts`, `src/render/planeMesh.ts`, camera, `src/world/builder.ts` with `room()`/`window()`/`shelf()`/`books()`/`desk()`/`lamp()`/`fan()` and one test chunk (an office room entered through a window from a dawn rooftop). Then `tools/shot.mjs` screenshots, then M2. Keep coupled engine/render work in the main session; hand isolated pieces (chunk templates for one space, bots, UI screens) to Sonnet workers with the ARCHITECTURE builder API as their contract.

**Milestones:** M1 core → M2 look (first council review) → M3 all seven acts + generator + bots → M4 UI, story, audio, modes → M5 perf tiers, polish, council → M6 deploy + final council.

## Working rules
- Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/sim-test.ts`, then screenshots/perf.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
