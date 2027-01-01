# Review rubric (score 1-5 each; ship needs every line ≥ 4)

Seats (build reviews): brief keeper (veto), art director, game-feel designer, mobile performance engineer, motion comfort, first-time player. Planning reviews: the planning council (README START HERE point 6). Full council at R2, R3, R6; three seats (brief keeper + two most relevant) otherwise (D15).

**Scoring rules (D15, pre-mortem):** each seat scores alone with evidence; one challenge round on disagreements only. Before any score, a seat lists three concrete flaws and compares the shot with the anchors below. Stills are judged at phone size (e.g. 844x390 landscape) on the **low and mid tiers**, never desktop-only. A seat scoring ≥ 4.5 triggers an adversarial re-score ("name the five worst things"). A panel that ranks the anchors wrong is discarded.

## Anchors (full text: docs/reviews/r1-planning/showcase-scout.md)
- **5 — known good:** Sable (Shedworks) first-person-close frames and the Brice Deguigne '26 baked interior hall (Codrops, 2026-11-25): one directional key light, warm against a cool complement; three or more value planes with distance lightened by fog; baked AO in every contact; bevelled edges catching light; wear and clutter in every 1 m patch; bloom only on light sources; a graded finish.
- **3 — competent but plain:** textured surfaces and some baked shading, but light is even, one or two value planes, clean untouched materials, no focal light, no fog depth.
- **1 — known bad:** the `v0-sideview` M1 shots (`shots/` of tag v0-sideview): procedural textures on plain boxes, uniform flat light, no contact shadows, no atmosphere.

## Lines
1. **Readability** — plane, hazards and safe air are distinguishable at a glance at phone size. 5: instant; 1: hazards blend into the set.
2. **Material richness** — surfaces read as real finishes (brick, plaster, grain, cloth, paper) yet stylized and coherent. 5: could be a commercial screenshot; 1: flat colours/boxes.
3. **Lighting and mood** — light guides the eye, each space has its own colour key, time of day is felt. 5: every screen is a composed shot; 1: uniform flat light.
4. **Level design** — intro/build/peak/release felt, landmarks, windows as payoffs, a sideways choice per act, no cheap deaths. 5: authored; 1: random clutter.
5. **Feel** — lift, glide, side taps, near-miss, crash and restart feel responsive and juicy; "one more try". 5: one more go; 1: fighting the controls.
6. **Story and vibe** — the letter, postmarks and ending land; UI is diegetic and polished. 5: moving; 1: none.
7. **Performance** — measured, not judged: p95 frame time, draw calls, memory, download size within SPEC budgets.
8. **Brief fidelity** — checked by the brief keeper against docs/BRIEF.md: every line met, nothing reinterpreted without a DECISIONS entry flagged at the top of START HERE. 5: all met; 1: core ask missed.
9. **Comfort** — FOV, bank, pitch, flashes within SPEC; reduce-motion works; colour-blind safe hazard language.
