# First-person and look research (session 3 restart): summary

Four Sonnet researchers, 2027-01-01. Details and sources in the files named; this page is the short version the SPEC cites.

## First-person flight (fp-games.md)
- Sourced: ~400-500 ms reaction budget; Flappy gap ratios; paper-plane game reviews complain most about physics feel, stutter and difficulty spikes. Tap-left/right steering exists in "Paper Plane!".
- Heuristic (unsourced, tune in play): 6-12 m/s; gaps 3-4x dart width early → 2.2x late; hitbox 15-20 % under the mesh; vertical FOV 65-80°; bank ≤ 10°; restart < 1 s.
- Comfort: constant speed within a room, level horizon, no bob/shake/FOV pulse, reduce-motion toggle. Touch ≥ tilt in lab studies: taps primary, tilt optional.
- Readability: one colour language everywhere (warm lit openings, dark desaturated hazards), telegraphs before commitment, never a hazard hidden behind another, a faint dart/nose cue for the hitbox.

## Beautiful web 3D (web-showcases.md)
- Verified recipe across Messenger, Forged.build, Susurrus, The Sleepers, a baked kitchen configurator, a Codrops low-poly world: **Blender Cycles baked lighting on a 2nd UV set**, a small realtime spec/reflection layer on top, fog as art direction, a cheap post grade (filmic tone map + LUT + bloom + grain), KTX2 + meshopt, auto-stepping quality tiers.
- Light layers per source let one bake serve several times of day.
- Richness comes from **modelling for light** (bevels, trim, thickness, clutter) + baked AO more than from texture maps.
- Calibration good shot: Sable (described in the file). Look targets per space are written there.

## Mobile GPU cost (mobile-gpu-costs.md)
- `WebGLRenderer` (r188) for v1; WebGPURenderer is 2-4x slower on some scenes and shaky on Safari.
- Cheap: baked lightmaps/AO, KTX2/meshopt, DPR caps, FogExp2, light-shaft cards, instancing/BatchedMesh. Expensive: SSAO (N8AO) and realtime shadows → high tier only. One merged pmndrs post pass.
- Budgets (low/mid/high): draw calls 80/150/250, tris 150k/300k/600k, GPU textures 200/320/500 MB; low runs 30 fps with no post passes.
- All ms numbers are estimates: measure on device.

## Assets (assets-pipeline.md)
- Poly Haven + ambientCG IDs per space, fetched by their JSON APIs; Kenney kits for distant skyline (kit contents unverified: kenney.nl blocks bots).
- Pipeline: Blender script assembles → UV2 → Cycles bake lightmap + AO → glTF → gltf-transform (meshopt + compressed textures). toktx is not installed; WebP via gltf-transform works without it (D13).
- Missing from CC0 libraries: washing machine, subway car, stairs → model in Blender.
- First 12 look-test assets listed at the end of the file.
