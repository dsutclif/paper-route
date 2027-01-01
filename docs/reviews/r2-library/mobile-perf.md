# Mobile performance engineer review (seat: mobile-perf), R2 library stills

Line owned: 7 Performance. Measured facts only; no frame-time, draw-call or GPU-memory number exists yet.

## Three flaws
1. No measured frame time or draw calls. The SPEC gate is p95 on mid with 4x CPU throttle and draws <=150 (mid) / <=80 (low). The stills prove nothing about either. Dense books (sheet mid 0, 2, 3) are the risk: unknown if they are instanced or merged.
2. Mid-tier frame cost on an iPhone X (A11, ~2.5M-pixel class GPU): 844x390 @1.5 DPR is ~0.74 Mpx, but HalfFloat framebuffer + MSAA x4 + mipmapBlur bloom + AgX + grade + vignette + noise (post.ts) runs a full-screen half-float chain every frame. MSAA x4 on a half-float target is the most expensive item; the iPhone X will struggle to hold 60 fps. Portrait (FOV 88) renders more wall per pixel.
3. Overdraw in the stills: four stacked additive window-shaft cards (8 m long, 1.7 m wide, atmosphere.ts) plus 500 additive dust points cover a large screen area in sheet frames 2, 3, 4 (window end). Additive fullscreen-ish quads are fill-rate-bound on tile GPUs. The window is also the bloom source, so bloom threshold 1.0 fires on the largest bright area.
Also noted: the corridor (frames 0, 1) shows deep shelf-to-shelf depth with dark multi-layer shelving; hidden geometry behind dark shelf faces is likely drawn (no occlusion culling in a fixed rail).

## Anchors ranking (for perf-relevant look per cost)
1. Sable-style baked hall (5): baked light gives richness with near-zero runtime cost; this library follows the same approach.
2. This library (lightmap + vertex-baked books): strong look per cost, but post chain is heavier than the anchor implies.
3. b-l.png (1): cheap and bad; no look per cost.

## Score: 7 Performance = 3.0
Evidence for holding at 3: size facts are excellent (9.3 MB of 25, 142k tris of 250k, 25 MB tex of 128; KTX2 in optimize.mjs gives ~1 byte/texel decoded, real GPU memory should be near the estimate). Static baked lighting means the fragment shader is cheap (no dynamic lights, no shadows on mid). But the rubric says "measured": no p95, no draw count, no throttled run exists, so it cannot pass 4. Triangle count is within mid (300k) and low (150k) budgets but at 142k it is nearly at the low budget (150k); low tier must also be within 80 draws.

## Three changes that raise the lowest line most
1. Measure now: run the mid tier with 4x CPU throttle and the Safari/Chrome device emulator on a real iPhone X class phone (or at worst an iPhone SE 2), log p95 frame time, renderer.info.render.calls and triangles for all five cameras, and commit the numbers. Target p95 <= 16.7 ms mid, <= 33 ms low; calls <= 150 / 80.
2. Cut post cost on mid: set `multiplicity`/MSAA from 4 to 0 on the composer (use FXAA/SMAA in the merged pass, or render with antialias on the opaque pass only), drop the frame buffer type to UnsignedByte on mid, and lower bloom to a 4-level mip chain or replace with a baked glow card on the window. Expected saving: ~30-40% of frame GPU time on A11.
3. Reduce overdraw and draws: replace the four stacked shaft cards with two (or one tapered cone) and lower additive area by ~50%; cull the shaft/dust entirely on the low tier (already done for dust, extend to cards at frames away from the window); merge/instance books per shelf bay so the scene is <= 80 draw calls for low.
