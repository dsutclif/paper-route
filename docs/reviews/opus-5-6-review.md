# Opus 5.6 review of sessions 1-5 (session 6, 2027-01-01)

Judged from code, docs, measured arithmetic and fresh stills. Ranked by what lifts the game most.

| # | Finding | Evidence | Call | Cost |
|---|---|---|---|---|
| 1 | **Nothing flies yet.** Five sessions went into one still. Dart size, hazard reading, comfort and "playable" can't be judged from stills, and the brief is a game. | `src/sim` is still the old side-view sim | **Redo the order:** flight through the library now, look work continues on a playable space (D16) | M |
| 2 | **The crushed blacks were a maths bug, not the bake.** The grade did `(c-0.5)*1.06+0.5` in linear space, which subtracts 0.03 linear: everything below sRGB ~49 clipped to black and the rest over-saturated. Four council seats scored this symptom and asked for new bake lights. | before/after of `still-library-0-mid` with the same bake | **Redone:** grade in display space, S-curve that can't clip, shadow lift to the complement | done |
| 3 | **Journey arithmetic is off by ~4x.** 7 acts x 40 s x 5.5 m/s = ~1,500 m of authored space; the library is 26 m = 6 s. | SPEC journey vs `build_library.py` | **Redo:** spaces of 60-90 m (13-18 s), a full run of ~2-2.5 min, second lap as replay (D17) | SPEC edit + longer library |
| 4 | **Tap physics don't fit the gaps.** Gravity 7 / tap 2.4 rises 0.41 m per tap; the spec's tightest gap is 0.40 m. Flappy's gap is ~2.2x its hop. | v²/2g | **Redo:** gravity 5, tap 1.7 (0.29 m hop, 0.68 s), gaps ≥ 0.65 m (D18) | S |
| 5 | **Reflections come from a generic studio env**, so varnish shows grey-violet light that isn't in the room, including inside dark shelves. | grey-violet shelf uprights in stills | **Redo:** capture the baked space itself into the env, and mask specular by the lightmap | S |
| 6 | **The dart is a flat, unlit sheet** with one fixed shade; it can't respond to lamp pools. | `dart.ts` MeshBasic | **Redo:** bake a light probe per metre of rail (ambient cube), light the dart from it, add translucency, paper thickness, wing flex; smaller in frame | M |
| 7 | **Books are boxes with one light value per face.** | `vertex_bake` brightest-corner rule | **Redo:** rounded spines, cream page tops, per-corner light with a floor, more spine designs with real titles | M |
| 8 | **The room is a corridor with a white rectangle.** No landmark, no height change, no view outside. | stills 0, 3 | **Redo:** canyon → tall reading hall with side sun → canyon → arched window with the city behind it | M |
| 9 | Perf number reported by `still.mjs` is wrong (1 call, 1 triangle: `renderer.info` resets on every post pass). | tool output | **Fix:** `info.autoReset = false`, reset per frame | S |
| 10 | Bake pipeline, KTX2/meshopt optimizer, size gates, normal-map relief, CC0 assets, rail + offset reading of the brief (D11/D14), audio engine | read through | **Keep** | - |
| 11 | Council method: six seats per iteration, max two look iterations | round 1 cost little but asked for bake changes to fix a shader bug | **Keep, changed:** the builder first checks each finding's cause; councils judge playable builds, not stills alone | - |
| 12 | Old side-view sim and tools (`src/sim/*`, `shot.mjs`, `sim-test.ts`, `smoke.mjs`) | dead code | **Drop** | S |
