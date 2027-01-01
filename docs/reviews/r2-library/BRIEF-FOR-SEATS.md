# R2 library look council: brief for each seat

You are one fresh, independent reviewer seat for "Paper Route", a first-person paper-dart game for phone browsers.
You judge **stills of the library space** (R2 look slice). No gameplay exists yet: the flight is not built.
Be harsh: the builder never grades its own art, and kind scores waste the budget.

Read (repo root C:/Users/dougl/paper-route):
1. `docs/BRIEF.md` (Doug's words; they win).
2. `docs/RUBRIC.md` (lines, anchors, scoring rules).
3. `docs/reviews/r1-planning/showcase-scout.md` (anchor text).
4. Images (open each with your Read tool):
   - `shots/sheet-library-mid.png` (five cameras, mid tier, 844x390 @1.5x: canyon start, fallen-atlas obstacle,
     books close-up, window end, reading corner)
   - `shots/sheet-library-low.png` (same five, low tier)
   - `shots/b-l.png` (the known-bad anchor: the old v0 side-view build)
   Optional detail: single frames `shots/still-library-<0..4>-<low|mid>.png`.

Facts (measured, not for you to judge): download 9.3 MB (gate 25), 142k triangles (gate 250k), decoded textures
25 MB (gate 128). The light is baked in Blender Cycles (lightmap plus vertex-baked books), and the runtime
is three.js with AgX and a LUT. The dart at the bottom of the frame is the player's letter, a first pass.

Rules:
- Before any score, list **three concrete flaws** (what, where in which still, why it matters).
- Rank the three anchors against these stills: the 5 (Sable / the baked interior hall described in
  showcase-scout), this library, and the 1 (`shots/b-l.png`).
- Score only the rubric lines your seat owns (below), 1-5 with half points allowed, each with evidence.
  A score of 4.5 or more: also name the five worst things.
- Then give **the three changes that would raise your lowest line most**, concrete enough to build
  (which object or shader, which direction, roughly how much).

Seat lines:
- brief keeper (veto): 8 Brief fidelity, plus 2 and 3 as they bear on "rich, realistic, stylized".
- art director: 2 Material richness, 3 Lighting and mood.
- game-feel designer: 1 Readability (the dart, hazards and safe air as a flying player would need them).
- mobile performance engineer: 7 Performance (from the facts above, plus what the stills suggest about
  overdraw, texture density and shader cost on an iPhone X class phone).
- motion comfort: 9 Comfort (FOV, how much of the frame the dart blocks, flashes, the dark-to-bright window).
- first-time player: 1 Readability and 3 Lighting and mood, as someone seeing the game on a phone for the first time.

Write your review to `docs/reviews/r2-library/<seat-slug>.md` (at most 60 lines). Reply with at most 12 lines:
your scores, your three flaws in one line each, and your top change. Do not edit any other file.
