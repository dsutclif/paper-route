# Paper Route

A letter folded into a paper dart flies across a city, from a kid's window at dawn to Grandma's window at night. One-thumb flight through a cutaway city of rooftops, offices, libraries, laundromats, stairwells and the subway. Runs in any phone browser.

Play: https://dsutclif.github.io/paper-route/ (once deployed) · Board: https://github.com/users/dsutclif/projects/2

---

## START HERE (hand-off; rewrite this section in place at every hand-off)

**Who works here:** autonomous Claude sessions, resumed by the local scheduled task `paper-route-resume` (every 3 h). Doug is away and answered all questions on 2027-01-01. Standing yeses: download CC0 assets (Google Fonts, Poly Haven, ambientCG, Kenney) and npm packages; the resume task; connectors were turned off account-wide (turn Gmail, M365, Drive, Sheets, Calendar, Notion, Granola, Claude Docs back on when the project ends); Farthest Outpost tasks `daytime-build` and `morning-session-tidy` were paused for this project (re-enable at the end).

**Budget:** the whole project must fit in one week of Doug's Pro plan. Ledger below: record weekly % at each session start/end. Stop and disable the resume task when the project total reaches 95%. Hand off at ~250k context. Sonnet for workers, Haiku for mechanical checks, Opus only for design/integration.

| Session | Date | Weekly % start → end | Project total |
|---|---|---|---|
| 1 (setup, research, core) | 2027-01-01 | 2 → ? | ? |

**Lock:** before working, read `.tmp/lock` (ISO time). If it is newer than 100 minutes, another session is working: stop at once. Otherwise write the current time there and refresh it at every commit. Delete it when you end.

**State:** research done (`docs/research/`), spec (`docs/SPEC.md`), decisions (`docs/DECISIONS.md`), rubric (`docs/RUBRIC.md`), feature list (`features.json`). Code: scaffold only.

**Next step:** build milestone M1 (core loop, input, plane physics, collision, plane model, camera, one test room), then M2 (textures, stage shader, post, rooftop + office + window transition).

**Milestones:** M1 core → M2 look (first council review) → M3 all seven acts + generator + bots → M4 UI, story, audio, modes → M5 perf tiers, polish, council → M6 deploy + final council.

## Working rules
- Read `docs/SPEC.md` before changing design; record any design change in `docs/DECISIONS.md`.
- Flip `passes` in `features.json` only with evidence (command output or screenshot path).
- Cheap checks first: `npm run check`, `node tools/sim-test.ts`, then screenshots/perf.
- The builder never grades its own art: use fresh reviewer seats with `docs/RUBRIC.md`.
- Dev server port 5199 (`npm run dev`). Push over SSH (`git@github.com:dsutclif/paper-route.git`).
