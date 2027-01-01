# Paper Route: mobile GPU cost research (2027-01-01)

Confidence key: [S] sourced from a fetched/searched page, [K] engineering knowledge, not verified this session. ms figures are relative estimates for iPhone X/11-class and Adreno 6xx at ~1080x2340 native; MEASURE on device before locking.

## 0. Renderer choice
- Latest three.js per GitHub releases page: r188 (21 Dec) [S https://github.com/mrdoob/three.js/releases]. Pin an exact version; verify year/number with `npm view three version`.
- WebGPURenderer has an automatic WebGL2 backend fallback (`forceWebGL` option) [S https://threejs.org/manual/en/webgpurenderer (search snippet; page 404'd on fetch)]. It is a separate renderer, not WebGLRenderer underneath; compute is unavailable on the fallback [S https://discourse.threejs.org/t/webgpurenderer-forcewebgl-true-vs-webglrenderer/87805/2].
- Reports of WebGPURenderer 2-4x slower than WebGLRenderer on same scene (r181) and ~2x CPU / 5-10x slower first frame on many-mesh scenes (r183, UBO issue #30560) [S https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904, https://discourse.threejs.org/t/webgpu-performance-issue/87939]. A dev reported WebGPU unusable on Safari 26.2 and went WebGL-only on iOS [S same search].
- Post-processing ecosystem (pmndrs `postprocessing`, n8ao, realism-effects) targets WebGLRenderer; WebGPU path uses TSL nodes (different stack).
- **Decision: WebGLRenderer (WebGL2) for v1.** Not production-safe on iOS/mid Android yet for a 60 fps target. Re-evaluate WebGPURenderer after a spike benchmark on a real iPhone.

## 1. Technique table (mobile cost / best impl / tiers)
| Technique | Mobile cost | Best three.js impl | Low | Mid | High |
|---|---|---|---|---|---|
| KTX2 textures | Saves VRAM 4-8x vs RGBA8; transcode 1-10 ms per tex on worker | KTX2Loader + gltf-transform | ON | ON | ON |
| Meshopt geometry | ~0 GPU; decode fast on main/worker | EXT_meshopt_compression | ON | ON | ON |
| HDRI IBL | PMREM one-off 20-80 ms (hitch); sampling ~0.3-1 ms | Pre-baked PMREM/cube, tiny | 64-128 cube or SH probe | 256 | 256-512 |
| Baked lightmap/AO | ~0 runtime | Lightmap in uv1 (`channel=1`), KTX2 | ON | ON | ON |
| Realtime shadow (1 dir) | 1-3 ms (extra pass + fill) | DirectionalLight, tight frustum around dart | OFF (blob decal) | 1024 PCF, dart only | 2048 PCF, SunLight CSM 2 cascades |
| SSAO/GTAO/N8AO | 3-8 ms mid, too heavy on X/11 | n8ao (half-res) or GTAOPass | OFF | OFF (baked AO) | n8ao half-res, low samples |
| Bloom | 1.5-4 ms (mip chain) | pmndrs `postprocessing` mipmapBlur | OFF (fake glow sprites) | half-res, 3-4 levels | 5 levels |
| Tone mapping | ~0 if in-shader | Built-in `NeutralToneMapping` or AgX | Neutral | AgX | AgX |
| LUT grade | 0.3-0.6 ms extra pass; free if merged | pmndrs LUT3DEffect merged in one EffectPass | baked in assets | merge w/ bloom pass | ON |
| Fog | ~0 | `FogExp2` built-in | ON | ON | ON + height fog via onBeforeCompile |
| Light shafts | cards: <0.3 ms; godray pass: 3+ ms | Additive cone/card meshes w/ soft alpha | few cards | more cards | cards + optional radial blur at half-res |
| AA | MSAA 4x: ~10-25% fill on TBDR if rendering direct; 2x-4x tile resolve cheap | See section 7 | none + DPR | MSAA 4x (direct) | MSAA + SMAA |
| Instancing/Batched | Draw-call reducer | InstancedMesh / BatchedMesh | ON | ON | ON |

## 2. KTX2 / Basis
- ETC1S: smallest files (~0.3-3 bpp on disk), lower quality, artifacts on gradients/normal maps. UASTC: higher quality, larger files (Zstd helps) [S https://www.donmccurdy.com/2024/02/11/web-texture-formats/, Basis README https://skia.googlesource.com/external/github.com/BinomialLLC/basis_universal/+show/HEAD/README.md].
- Both are transmission formats: GPU memory is set by the TRANSCODED target (ASTC 4x4 = 8 bpp, ETC2 RGBA 8 bpp, BC7 8 bpp, ETC1 RGB 4 bpp), not by codec choice. So codec choice = download size + quality; VRAM is ~same [S Vulkan/basis docs https://docs.vulkan.org/samples/latest/samples/performance/texture_compression_basisu/README.html].
- iOS transcodes to ASTC; Android to ASTC (mid/high) or ETC2. Always plan on ASTC 4x4 = 1 byte/px, +33% with mips.
- Rule: ETC1S for albedo/emissive/most env art (big win on size); UASTC for normal maps, LUTs/lightmaps with gradients, UI sprites with alpha. Skip normal maps where possible on low tier.
- Budget: 1024^2 ASTC with mips ~1.4 MB; 2048^2 ~5.6 MB; 4096^2 ~22 MB. Prefer 1024 atlases, 2048 only for hero.
- Setup: one shared `KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer)`; copy `three/examples/jsm/libs/basis/` to static; `.setWorkerLimit(2-4)`; without `detectSupport` it throws [S unpkg KTX2Loader source]. Plug into `GLTFLoader.setKTX2Loader()` and `.setMeshoptDecoder(MeshoptDecoder)`.
- Gotcha: PVRTC/alpha black-white on old iPads [S https://discourse.threejs.org/t/basis-textures-with-alpha-appearing-fully-black-and-white-on-some-ipads-and-older-mobile-devices-when-rgb-pvrtc-4bppv1-format-is-used/22575]; fine for iPhone X+ (ASTC).
- Pipeline [K]: `gltf-transform optimize in.glb out.glb --texture-compress ktx2 --texture-size 1024` (`etc1s` default; `uastc` per texture via `gltf-transform uastc`), `--compress meshopt`. Standalone: `toktx --t2 --encode etc1s --clevel 4 --qlevel 200 --genmipmap`. Always `--genmipmap`; mips are mandatory for aliasing at speed.
- Dispose: `texture.dispose()` + `renderer.info.memory.textures` to track; KTX2 transcoded data stays on CPU until uploaded, free source.

## 3. Meshopt vs Draco
- Meshopt: fast decode (near memcpy with filters), good with gzip/brotli, supports quantization, works on animations/morph; decoder ~20 KB WASM. Draco: better raw ratio on static meshes but slower decode (worker, ~50-200 ms per big mesh), bigger decoder (~300 KB+), single DRACOLoader reuse needed [S https://discourse.threejs.org/t/ios-webview-crash-when-45mb-glb-loaded/61515 (advice: reuse DRACOLoader, reduce with gltf-transform)].
- **Pick meshopt** for streaming chunks (low hitch). Quantize positions 14-16 bit, UV 12-14 bit. Note GPU memory is what the mesh is after decode, so quantization (KHR_mesh_quantization) also shrinks VRAM.

## 4. IBL / env maps
- PMREM from HDR on device is a hitch (tens of ms, plus float RT support differences). Bake offline: pre-filtered cubemap/equirect KTX2 or use `PMREMGenerator.fromScene` once at load behind the loading screen; never per frame.
- Stylized paper-toy look needs little IBL: hemisphere light + one directional + small env (128 equirect) is enough. `scene.environmentIntensity` for tuning. Sky as gradient shader, not HDRI texture, on low tier.

## 5. Baked light / probes
- Bake lightmap+AO in Blender (Cycles) to atlas, apply via `material.lightMap` with `texture.channel = 1` (uv2 was renamed to channel in recent three). Dynamic objects (dart, birds) use a hemisphere/ambient + optional LightProbe (L2 SH from baked cube, 27 floats, ~free).
- Bake AO into vertex colors for small props: zero texture memory.
- Baked > realtime on every tier; this is the main way to hit 60 fps.

## 6. Shadows
- Realtime shadows on mobile cost an extra geometry pass plus depth fill and PCF taps (and big shadow maps crash Safari: "a problem repeatedly occurred" with too-large shadow maps [S https://discourse.threejs.org/t/a-problem-repeatedly-occurred-in-safari-when-shadow-map-size-too-big/44542]).
- Keep <=2048, prefer 1024. Fit the frustum tight around the dart (first-person: shadow only what's near the player). Use `shadow.autoUpdate=false` + updates at 30 Hz for static casters. `PCFShadowMap` not VSM/PCFSoft.
- three r186 added SunLight with cascaded shadow maps (built in) [S GitHub releases r186]; legacy `CSM` addon also exists. High tier only, 2 cascades.
- Low/mid: baked shadows in lightmap + a blob/projected decal under the dart (1 quad).

## 7. AO (SSAO/GTAO/N8AO)
- Screen-space AO needs depth (+normals) and breaks tile-based rendering (intermediate textures, additional resolve) [S https://docs.unity.com/en-us/engine/current/manual/xr/graphics/on-tile-rendering; https://developers.meta.com/vr/documentation/unreal/gpu-impaired-algorithms/]. Expect 3-8 ms even half-res on A11/A12; do not ship on low/mid.
- High tier only: `n8ao` (pmndrs-compatible EffectComposer pass, `halfRes: true`, `aoSamples 8-12`, denoise 4-8, `quality: performance`). Otherwise baked AO.

## 8. Bloom, tone mapping, grading
- Mipmap bloom (pmndrs `postprocessing` BloomEffect, `mipmapBlur: true`) is far cheaper than Gaussian multi-pass; dual-filter down/up sampling gives stronger blur at lower cost (Arm: up to 14x faster at 1080p vs naive) [S https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/post-processing-effects-on-mobile-optimization-and-alternatives]. Run on half-res, `levels` 4-5, `luminanceThreshold` high so it only hits the sun/lights.
- Every full-screen pass = full framebuffer read+write through memory (no tile residency): ~0.5-1.5 ms each on A11. Merge everything (bloom + tonemap + LUT + vignette) into ONE EffectPass; pmndrs merges effects into one shader.
- Tone map: in-material `NeutralToneMapping` (Khronos PBR Neutral, preserves colour: best for stylized albedo) [K]; AgX for dramatic sunsets (filmic, less hue shift than ACES); ACES oversaturates/crushes. Without post: set `renderer.toneMapping` (free). With pmndrs composer set renderer to NoToneMapping and use ToneMappingEffect.
- LUT: 32^3 strip LUT as 3D/2D texture, 0.1-0.3 ms when merged. On low tier bake grade into textures/vertex colours and drop pass.

## 9. Fog and shafts
- `FogExp2` is essentially free, and doubles as occlusion/LOD hider: set far = cull distance so pop-in is hidden. Height fog: patch fog chunk via `onBeforeCompile` (1 extra mul); costs ~0 (ALU only).
- Light shafts: camera-facing additive quads/cones with soft alpha gradient, `depthWrite:false`, low overdraw (limit screen coverage; overdraw of big alpha quads is the real TBDR cost). Godray post-pass: 3+ ms, skip except high tier.

## 10. AA and resolution
- TBDR GPUs (Apple, Adreno, Mali) do MSAA resolve in tile memory cheaply IF the scene renders straight to the canvas/MSAA render target; cost rises when an MSAA RT must be resolved to a texture for post (one extra resolve/pass). `antialias:true` on the default framebuffer is the cheapest AA: keep it for low/mid WITHOUT post, or use a single MSAA RT into composer (`multisampling: 4` in pmndrs, use 2-4 max; r188 clamps to MAX_SAMPLES [S releases]).
- FXAA: 0.4-0.8 ms, blurs; SMAA: 1-2 ms, better; TAA: needs velocity/history, ghosting on fast flight, extra RT; skip for a fast-camera game.
- DPR cap: mobile panels are 2-3x DPR; rendering at 3x is ~2.25x cost of 2x. Cap 1.5 (mid), 1.0-1.25 (low), 2.0 (high). Fill-rate is the #1 mobile bottleneck; cap DPR first, do not cut polys [S https://discourse.threejs.org/t/what-are-your-best-practices-for-keeping-three-js-scenes-performant-on-mobile-devices/95775 (search summary)].
- Dynamic resolution: adjust `renderer.setPixelRatio` in steps (1.5 / 1.25 / 1.0 / 0.85) with hysteresis; resize causes canvas realloc, so do it at most every 1-2 s. Prefer a fixed-size canvas + CSS scale and change only the drawing buffer. Upscale with CSS `image-rendering`/bilinear.
- Gotcha: iPhone + `powerPreference:'high-performance'` hurt a skinned scene on iPhone 12 Safari 17.5 (WebKit bug) [S https://bugs.webkit.org/show_bug.cgi?id=276959]; leave `'default'` and test both.

## 11. Instancing / batching / LOD / culling
- Draw calls: PlayCanvas low-end mobile target 100-200; community guidance <100-150 for 60 fps; triangles rarely the limit, draw calls + fill + transparency are [S https://developer.playcanvas.com/user-manual/optimization/guidelines/, https://discourse.threejs.org/t/what-are-your-best-practices-for-keeping-three-js-scenes-performant-on-mobile-devices/95775].
- `InstancedMesh` for repeated props (trees, rooftops, paper planes): 1 draw call each; set `frustumCulled=false` only with a valid manual bounding sphere; `instanceMatrix.setUsage(DynamicDrawUsage)` only if updated. `BatchedMesh` for varied geometry sharing one material: per-instance culling + sorting; r187/r188 fixed leaks/sort bugs [S releases]. Use a single atlased material per chunk.
- LOD: 2-3 levels, plus distance fade via fog; impostor cards beyond ~150 m. LOD via `BatchedMesh` is manual. Precompute bounding spheres; `matrixAutoUpdate=false` for statics.
- Transparency: sort, keep alpha-tested (alphaToCoverage) over blended where possible; avoid double-sided on large meshes (backface doubling fill).
- Shared materials/programs: each unique material flavour = shader compile (hitch).

## 12. Streaming and compile
- Stream world in chunks (e.g. 64-128 m). Load with `GLTFLoader` (meshopt, KTX2) in async; upload textures gradually: `renderer.initTexture(tex)` for 1 texture/frame; create/dispose on a budget of ~1-2 ms/frame. GPU upload of big textures in one frame is the main hitch source.
- `renderer.compileAsync(scene, camera)` precompiles programs with KHR_parallel_shader_compile, no stall; call on newly-loaded chunk while it is not yet in the scene (or attached invisible) [K]. In WebGPURenderer r187 compileAsync runs pipelines in parallel and r188 rewrote it [S releases].
- Pool and reuse chunks (object pools), dispose geometry/material/texture on unload; call `renderer.info` each second in debug mode. Keep 1 shared set of materials so chunk streaming does not compile new programs.
- Warm-up: render a hidden frame of each material variant during loading screen.

## 13. Tier detection and adaptive quality
- Read `WEBGL_debug_renderer_info` UNMASKED_RENDERER [K]: Apple browsers report "Apple GPU" only (no model), so combine with `devicePixelRatio`, `screen` size, `navigator.hardwareConcurrency`, `navigator.deviceMemory` (Chrome only) and a benchmark. Android: parse "Adreno (TM) 6xx/7xx", "Mali-G7x/G7xx". Use known-list: Adreno <=618 / Mali-G52/G57 or older = low; Adreno 619-650 / Mali-G76+ = mid; Adreno 7xx / Mali-G710+ / Apple GPU on iPhone 13+ = high. Many browsers mask strings; never rely solely.
- Benchmark: run 1-2 s of a hidden real scene at start, median frame ms; pick tier: >20 ms low, 12-20 mid, <12 high [K].
- Runtime controller: rolling 60-frame average (and p95); if >18 ms for 2 s, step DOWN (order: DPR -> bloom -> shadows -> AO -> MSAA -> density of instances); step UP only after 10 s at <11 ms, with cooldown, never oscillate (hysteresis, max 3 flips then lock). R3F `PerformanceMonitor` pattern: onDecline/onIncline with flipflops [S https://r3f.docs.pmnd.rs/advanced/scaling-performance].
- Note iOS caps rAF to 60 (30 in Low Power Mode); detect with refresh-interval sampling and target 30 in LPM.

## 14. iOS Safari memory
- No published figure; pages are killed/reloaded on memory pressure, not physical RAM; symptoms: silent tab reload, `webglcontextlost` [S https://bugs.webkit.org/show_bug.cgi?id=300782 and https://developer.apple.com/forums/thread/741624 (search summaries)]. Community numbers: 256 MB canvas-memory error on some builds; ~500 MB VRAM on old devices (unverified) [S babylon/three forums].
- Practical [K]: iPhone X/11 (3-4 GB RAM) tab limit commonly observed ~1-1.4 GB total incl. JS heap; plan GPU textures + buffers <= 250-300 MB on low, 400 MB mid, 600 MB high; JS heap < 150 MB. Use `renderer.info.memory` to count and log. Drawing buffer counts: 1170x2532 RGBA at DPR 3 = 12 MB per buffer; with depth + MSAA x4 + post RTs can reach 100 MB; another reason to cap DPR.
- Listen for `webglcontextlost`/`restored` in `renderer.domElement`: call `preventDefault`, show "reloading", rebuild. Avoid 4096 textures, non power-of-two oddities, huge single GLBs (>30 MB) [S https://discourse.threejs.org/t/ios-webview-crash-when-45mb-glb-loaded/61515]. Reuse one decoder instance.

## 15. Recommended tiers
| Setting | Low (X/11, Adreno 5xx/6xx lo) | Mid (Adreno 6xx hi, Mali-G7x) | High (A14+, Adreno 7xx) |
|---|---|---|---|
| Target fps | 30 | 60 | 60 |
| Renderer | WebGLRenderer | WebGLRenderer | WebGLRenderer |
| DPR cap | 1.0-1.25 | 1.5 | 2.0 |
| AA | none (FXAA only if DPR<1.25 after testing) | MSAA 2-4 direct | MSAA 4 + SMAA optional |
| Shadows | blob decal, baked | 1 dir 1024 PCF | 2048 / SunLight 2 cascades |
| AO | baked | baked | baked + n8ao half-res |
| Bloom | fake sprites | half-res 3 levels | half-res 5 levels |
| Post passes | 0 | 1 merged (bloom+tonemap+LUT) | 1 merged + n8ao |
| Tone map | Neutral in-material | AgX | AgX |
| IBL | SH probe | 128-256 PMREM | 256-512 |
| Fog | FogExp2 | FogExp2 | FogExp2 + height |
| Shafts | few cards | cards | cards (+godray opt) |
| Textures | 512-1024 ETC1S, no normals | 1024 (2048 hero) | 2048 |
| View distance | ~250 m | ~400 m | ~600 m |
| Instance density | 50% | 75% | 100% |

## 16. Per-frame budget for Paper Route (with cap)
| Item | Low | Mid | High |
|---|---|---|---|
| Draw calls | <= 80 | <= 150 | <= 250 |
| Triangles (visible) | <= 150k | <= 300k | <= 600k |
| GPU texture MB | <= 200 | <= 320 | <= 500 |
| Total GPU mem (incl. buffers/geom) MB | <= 260 | <= 400 | <= 650 |
| Full-screen passes | 0-1 | 1-2 | 2-4 |
| Unique shader programs | <= 15 | <= 25 | <= 40 |
| Frame budget ms (GPU) | 30 | 13 | 13 |
| Streamed chunk upload per frame | 1 tex <= 1 MB | <= 2 MB | <= 4 MB |

## 17. Caveats and next steps
- Numbers marked [K] are estimates; first task is a 1-day benchmark scene on an actual iPhone X/11 and a mid Android (Adreno 6xx) measuring: draw calls, fill, each effect's ms (use `EXT_disjoint_timer_query_webgl2` on Chrome Android; Safari lacks it; use Instruments/Safari Web Inspector timelines).
- Verify the r188 version claim (the fetched page showed no year) and that KTX2Loader/BatchedMesh APIs match before coding.
- Unverified: exact n8ao/realism-effects mobile ms; no source found. realism-effects (SSGI/SSR/TRAA) is too heavy for mobile: skip.
