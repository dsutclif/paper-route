# Mobile web tech and performance: research (2027-01-01)

Method: 8 web lookups plus established engineering knowledge. Items marked (unverified) are my judgement or came from forum/vendor posts, not official docs.

## Findings

**WebGPU status.**
- WebGPU is in iOS/iPadOS/macOS 26 Safari (web.dev "WebGPU is now supported in major browsers"). Android Chrome has it since v121, only Android 12+ with Qualcomm/ARM GPUs (same source; localized copies disagree on Chrome version, so treat as uncertain).
- Three.js WebGPURenderer (`three/webgpu`) falls back to a WebGL2 backend automatically, but Three.js still calls it experimental, and features needing native WebGPU (compute) don't work on the fallback (three.js manual; discourse threads).
- Phones older than iOS 26 (iPhone X tops out at iOS 16; it cannot run 26) and many 2019-20 Androids get no WebGPU at all.



**Textures.** KTX2 keeps textures compressed on the GPU (about 4x less VRAM than RGBA; Don McCurdy, "Choosing texture formats"; Three.js KTX2Loader docs). ETC1S is smallest download and weaker quality; UASTC is higher quality, files 1-2x JPEG size, good for normals/gradients. Use one KTX2Loader instance (each loads a transcoder and workers). A forum thread reported compressed textures using more memory in one demo; maintainers suspected setup, so measure.

**DPR and dynamic resolution.** Three.js manual warns raw devicePixelRatio causes excess GPU load; common practice is to clamp to 2 (forum and articles). Clamp on resize too; fractional OS scaling can make DPR lie. A discourse thread describes adaptive pixel ratio stepping up only as far as the device sustains.

**Frame pacing / Low Power Mode.** iOS Safari caps requestAnimationFrame at about 30 fps in Low Power Mode. A WebKit engineer called this intentional (WebKit bug 215745); it varied across iOS 13/14. There is no web API to detect it (Battery API absent in WebKit). Only heuristic: sustained rAF deltas near 33 ms (my suggestion). Cross-origin iframes are also throttled to 30 on iOS (Motion.dev article), which matters for portal embeds.

**iOS Safari stability.** WebKit bugs and Apple forum threads show: "WebGL: context lost" after backgrounding or locking (iPadOS 17 thread), crashes tied to GPU memory on iOS 18.2/18.3 (Apple forum 778735), memory not released between WebGL pages, and leaks from repeatedly resizing an on-screen WebGL canvas (Apple forum 668999). Memory is capped by process limits, not by physical RAM.


**Testing without devices.** Chrome DevTools emulation gives touch/viewport/CPU throttling but not real GPU behaviour (Chrome blog). iOS Simulator needs a Mac and is not a real GPU. Safari Web Inspector over cable to a real iPhone is the way to profile (Apple docs "Inspecting iOS"); cloud farms offer remote Safari debugging (pCloudy; BrowserStack similar, unverified). A WebKit bug showed the Safari "WebGL via Metal" flag changed one game from 60 to 39 fps, so GPU results depend on browser build. Searches found nothing specific on Playwright/Lighthouse for WebGL; see recommendations.

## Recommendations for this game

**Engine and API**
1. Three.js with the classic WebGLRenderer (WebGL2) and an orthographic or shallow-perspective camera. Do not ship WebGPURenderer at launch: experimental, no benefit for a flat-ish layered scene, and the fallback path adds testing surface. Revisit in mid-2027. Keep custom shaders as plain GLSL (portable), not TSL-only.
2. Only import what you use (`three/src` named imports) to hold the engine under about 150 KB gzipped.

**Budgets (per frame, at the worst level)**
- Draw calls: target 60, hard cap 120. Transparent layers count.
- Triangles: under 100k (this should be easy; the game is mostly quads).
- Texture atlases: one to three atlases, 2048 x 2048 max on the low tier (4096 only on high tier). Total texture memory under 120 MB GPU on the low tier; assume the tab is killed well below 1 GB total on an iPhone X-class device (2-3 GB RAM).
- Full-screen overdraw: average 2.5 layers or fewer across the screen on low tier, 4 max. Use alpha-tested or tight-polygon (cropped) quads for parallax layers rather than giant transparent rectangles; merge far layers into one baked backdrop. Fill rate, not vertex work, is the likely limit (standard mobile GPU knowledge).
- Shaders: `mediump` for colour/UV math, `highp` only for positions and big-range values. No dynamic branching on per-pixel data, no dependent texture reads in fragment loops, no real-time lights. Bake lighting into atlases as planned. Post-processing: at most one full-screen pass (e.g. cheap vignette/colour grade folded into a single shader); bloom only on the high tier at half resolution.
- Bundle: initial download under 5 MB gzipped (meets Poki 5/8 MB and CrazyGames); first interaction within 3 s on 4G; total assets under 20 MB, lazy-load later levels during play. Procedural textures: generate in a worker with OffscreenCanvas where available, time-sliced so no single task exceeds 16 ms; show the title screen first and fill in the rest.

**Textures**
- Ship KTX2: ETC1S for albedo/backgrounds (tiny), UASTC for gradients, UI and any normal-like data. Keep a PNG/WebP fallback only for devices with no compressed format (rare). Mipmaps on for anything that scales or sits at distance; off for pixel-exact UI. Procedurally generated textures stay uncompressed RGBA: cap each at 512-1024 and pack into the atlas.

**Resolution and tiers**
- Render scale = min(devicePixelRatio, cap). Caps: low tier 1.0-1.25, mid 1.5, high 2.0. Also cap the drawing buffer at about 1.3 MP on low tier and about 2.5 MP on high (an iPhone 17 at DPR 3 would otherwise be 7+ MP).
- Tier detection: 1.5 s frame-time benchmark on the title screen plus hints (hardwareConcurrency, deviceMemory); never hints alone.
- Dynamic resolution: measure a rolling 60-frame median; if over 18 ms, drop scale by 0.1 (floor 0.6 of the tier cap); if under 13 ms for 4 s, raise by 0.05. Change at most once per second, and avoid resizing the canvas on every change (resize leak on iOS): render to a fixed-size canvas and change `setViewport`/scissor region, or resize in coarse steps only (3-4 levels).

**Loop and timing**
- Fixed-timestep simulation at 60 Hz (accumulator, max 3 catch-up steps, clamp dt to 50 ms); render with interpolation so 120 Hz screens and 30 fps (Low Power Mode) both look right. Scroll speed must be in world units per second, never per frame.
- Use the rAF timestamp, not `Date.now()`. Detect rAF deltas near 33 ms for 2 s: switch to 30 fps logic and lower the render tier (you can't get 60 anyway), and don't show "slow device" messaging.

**Memory, GC, thermals**
- Zero allocation in the frame loop: preallocate Vector3/Matrix4, pools for obstacles, particles, and sounds; no closures or array literals per frame; reuse typed arrays. Use InstancedMesh or one dynamic merged buffer for repeated props. Verify with the Chrome Performance memory timeline: flat sawtooth-free heap during 5 min of play.
- Thermal: phones throttle after 30-120 s of load (noted in perf write-ups). Design to run at about 70% of frame budget (11 ms of 16.7), and let dynamic resolution step down over a long session. Soak test 15 min.

**iOS Safari specifics**
- Handle `webglcontextlost`/`webglcontextrestored`: preventDefault on lost, show a pause screen, rebuild textures (regenerate procedural ones) and buffers on restore; keep a CPU-side description of the scene to rebuild from. Test by `WEBGL_lose_context.loseContext()`.
- Audio: create/resume the AudioContext in the first `touchend`/`click` handler (iOS doesn't count `touchstart`); a silent "start" tap on the title screen does this naturally. Mute switch affects Web Audio differently from media elements (unverified).
- Layout: `viewport-fit=cover`, `100dvh`, safe-area insets via `env(safe-area-inset-*)`, resize handler on `visualViewport`. `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`, and prevent default on `touchstart`; use pointer events (`pointerdown`, not click) for lowest latency. No Fullscreen API on iPhone: offer an add-to-home-screen prompt with `apple-mobile-web-app-capable` meta and a manifest (standalone mode removes the URL bar).

**Testing and budgets**
- CI: Playwright with Chromium and WebKit, headless with software GL (SwiftShader) only for smoke/functional tests and for asserting draw calls, triangle counts, texture memory and bundle size via `renderer.info` exposed on `window.__perf`. Fail the build on budget breach. Frame-time numbers from software GL are meaningless; don't gate on them.
- Chrome DevTools: CPU throttle 4x-6x approximates a 2019-20 mid Android's main-thread load (JS cost only, not GPU).
- Real devices: buy or borrow one iPhone X (or 8/XR) and one 2019-20 Android (e.g. Galaxy A-series); use Safari Web Inspector / chrome://inspect. Cloud farms (BrowserStack, pCloudy, AWS Device Farm) for a quick matrix check of iOS 16/17/18 and 3-4 Androids; remote debugging there is slower, so use for validation not iteration.

## Pitfalls to avoid
- Giant transparent full-screen parallax quads stacked 6+ deep: overdraw kills mid-range GPUs.
- Relying on devicePixelRatio untouched (iPhone 17 = 3x) or resizing the canvas every frame (iOS memory growth).
- WebGPURenderer "because it is new": experimental, and a fallback you must test anyway.
- Frame-based movement: breaks at 30 fps (Low Power Mode) and 120 Hz.
- Allocating in the frame loop (vectors, arrays, event objects): GC hitches show as random 20-40 ms spikes.

