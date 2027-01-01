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
| 2 (M1 core, resume task) | 2027-01-01 | 6 → 6 (5-h window 31 → ~38) | ~4 % |

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**History (session 1):** research done (`docs/research/`), spec (`docs/SPEC.md`), decisions (`docs/DECISIONS.md`), rubric (`docs/RUBRIC.md`), feature list (`features.json`), full engine design (`docs/ARCHITECTURE.md`: read it, it is the build plan). Code: `src/types.ts`, `src/sim/` (tuning, level data + grid + animated capsules + RNG, plane physics with flap/turn/glide/dive, graze-vs-crash collision, events); `node tools/sim-test.ts` passes. Two Sonnet workers built, in the same folder, `src/render/texgen.ts` + `src/debug/atlas.ts` + `debug-atlas.html` + `tools/shot-atlas.mjs` (GPU procedural texture atlas, 42 materials) and `src/audio/*` + `debug-audio.html` + `tools/audio-check.mjs` (procedural WebAudio). Both are committed. Audio passes its offline level checks (not yet heard by anyone; wind SPEED_REF=14 in src/audio/engine.ts). Atlas: all 42 cells seamless, but cold generation is ~1.8 s (shader compile; per-cell draw <15 ms): hide it behind the title screen and use KHR_parallel_shader_compile. High mips bleed across cells: clamp LOD in the stage shader (max ~4). Weakest cells to improve later: wallpaperDamask, woodPanel, woodDark, the three plasters (too cloudy), glass. Proof shots: shots/atlas.png, shots/tiling*.png (node tools/shot-atlas.mjs regenerates them).

**State (end of session 2, 2027-01-01): M1 core is done and playable** (commit abffd24 + hand-off commit). `npm run dev` → http://localhost:5199 : tap/press right or left half (or arrows/AD/space) to fly a dawn rooftop (chimney, washing line, water tank), cross a street gap, enter an office tower window (4 cutaway floors), dodge 2 ceiling fans + a swinging pendant, exit the far window. New files: `src/main.ts` (120 Hz fixed loop, interpolation, pointer halves + hold + 100 ms buffer, keyboard, respawn at checkpoint, audio hooks, `window.__game` debug API, URL params x/y/f/t/pause/noui/tier), `index.html` (placeholder "Tap to fly" card), `src/render/stageMaterial.ts` (the one world shader: atlas with clamped LOD, tangent frame from axis normal, hemi + wrapped key + 4 lamps + spec + rim + cavity + vertex AO + world grime + depth fog; PAPER define for the dart; in-shader ACES + gamma until post.ts exists, LINEAR_OUT define ready for it), `src/render/stage.ts` (GeoBuf, addBox/addTube with analytic AO planes, one merged mesh + fan/pendant meshes, nearest-4 lamp pick), `src/render/planeMesh.ts` (fold-geometry dart, yaw wingover, roll to show the wings, pitch, squash, crumple), `src/render/camera.ts`, `src/render/palette.ts` (rooftop dawn / office / street keys blended by camera), `src/render/sky.ts` (gradient + sun), `src/world/builder.ts` (box/cyl/rope, room with window openings + facade `ext` mat, windowFrame, shelf, books, desk, deskLamp, fan, pendant, chimney, washingLine, space/checkpoint/lift), `src/world/chunks/test.ts`. Tools: `node tools/shot.mjs [name=x,y,f,t ...]` (portrait+landscape at DPR 2 → shots/), `node tools/sheet.mjs out.png a.png b.png …` (contact sheet; read sheets, not single shots, to save tokens), `node tools/smoke.mjs` (flies 6 s: 0 console errors, heap 15.4→15.7 MB incl. respawns). Perf on this laptop (Adreno X1-85): 8 draw calls, 19.6k tris, atlas 1.7 s cold. DECISIONS D9: dart drawn 1.35× hitbox, landscape min visible height 11 u. features.json: plane-physics + collision pass. Known gaps: heap not yet flat (PaletteMixer makes closures per frame, Stage.update sorts with a closure, respawn allocates) → fix in M5; only rooftop/office/street palettes exist; the section cuts are plain dark concrete; office light is flat (no window light pool yet); fans are 2-blade (collider = side projection of a 2-blade rotor, keep it that way).

**Next step:** M2 look, in this order, then the first council review (RUBRIC, fresh Sonnet reviewer seats, with the calibration shots): (1) `src/render/post.ts` (render to target, grade per zone, vignette, grain; switch the stage material to LINEAR_OUT) ; (2) `src/render/fx.ts` light cards: window light shafts/pools in the office, dust motes, warm lamp glows, fan motion-blur disc (readability of the hazard); (3) far city silhouette layers in sky.ts (3 depths) for outdoor spaces; (4) bevelled box edges or edge highlight in the shader so props stop reading as plain boxes; richer rooftop (vents, antenna, pipes) and a better building-B facade; (5) re-shoot with `tools/shot.mjs`, sheet, then council. Keep coupled render work in the main session; a Sonnet worker can build fx.ts or the far-city layers from this brief.

**Milestones:** M1 core → M2 look (first council review) → M3 all seven acts + generator + bots → M4 UI, story, audio, modes → M5 perf tiers, polish, council → M6 deploy + final council.

## Working rules
- Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/sim-test.ts`, then screenshots/perf.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
