# Web showcases and look targets for Paper Route
Date 2027-01-01. Evidence tags: [V] = read on the cited page; [U] = named by press/devs but pipeline not verified; [K] = my own knowledge of commercial games, not web-verified in this pass.
Caveat: several big names (Active Theory, Lusion, Igloo Inc, Coastal World, Bruno's folio-2025) have thin public pipeline detail; I did not invent any.

## 1. Showcases (what is real, how it works)
1. **Brice Deguigne portfolio '26** (Codrops) [V] https://tympanus.net/codrops/2026/11/25/brice-deguigne-3d-portfolio/
   - Lighting baked once in Blender Cycles; each surface has a 2nd UV set used only for the lightmap; no realtime lighting. Export script does bake+export in one command.
   - Only camera-visible faces exported (camera barely moves). GLB geometry, WebP textures. Page weight 8.8 MB -> ~3 MB before the room opens.
   - Normal maps REMOVED (barely visible under baked light); heavier texture compression "no visible loss".
   - Post: grain, chromatic aberration, vignette, bloom. Atmosphere: smoky ground fog, light shafts cut by pillars, dust that glows only inside shafts, mist puffs.
   - Only floor reflection is live (1/3 res, ~40 fps cap; frozen after one render on phones).
   - Four quality tiers picked from GPU name; auto step-down on low fps, remembered. Galaxy A54 reaches 50-60 fps. Three.js WebGPU/TSL with WebGL2 fallback.
2. **Forged.build** (Codrops) [V] https://tympanus.net/codrops/2025/10/20/from-garage-to-browser-forged-build-and-the-webgpu-revolution/
   - Blender bakes indirect light, colour bleed, ambient tone into diffuse lightmaps packed into atlases; GLB+Draco, lightmaps as separate KTX2.
   - Hybrid: baked base + small realtime GGX specular layer (per-material 0..1 blend) for glints that move with the camera; hero object (car) is only full PBR.
   - Custom tone mapper balances baked colour vs dynamic spec; soft vignette, slight RGB shift, grain; screen-space directional occlusion for AO/bounce.
   - Tiers: High (all), Mid (half-res lightmaps, slower reflection updates), Low (baked only, no post). "Smooth motion first, fidelity second."
3. **Messenger by Abeto** [V, partial] https://www.awwwards.com/messenger.html
   - Colour system = a 16x16 texture per colour (palette atlas); changing one atlas regrades the whole world's mood.
   - Custom per-pixel outline system (thickness/colour/opacity) gives the hand-drawn, imperfect look. No bloom/post pass described; lighting model not described.
   - 4 LODs, assets unloaded when unused, Houdini+Blender, explicitly targets older phones; iPhone Safari kills tabs that exceed memory. Vegetation = designed foliage/grass geometry + shaders, not blobs. Wet clothing darkens and dries.
4. **Susurrus** (Codrops) [V] https://tympanus.net/codrops/?p=113145
   - ONLY post pass is a simplified Kuwahara (painterly) filter; built before models done so it could be tuned early; vertex stage skips full MVP (cheap, fails only at close camera).
   - Water: very low-res MeshReflectorMaterial + custom shader plane -> watercolour feel. Built for mobile/older devices.
5. **Low-poly 3D world "Blender + Three.js"** (Codrops 2025) [V] https://tympanus.net/codrops/2025/04/08/3d-world-in-the-browser-with-blender-and-three-js/
   - SimpleBake + Cycles "Combined", 4096 bakes (downscale later), 2nd UV per object, UVPackMaster, objects grouped into shared texture sets; MeshBasicMaterial at runtime.
   - KTX2 ETC1S via gltf-transform (quality ~155) + Draco; worse compression in peripheral areas, dark/dirty materials hide artefacts; leaf cards for plants; instancing.
   - Tested iPhone 12; too many concurrent loads caused "context lost" on Safari. ~6 s load.
6. **The Sleepers** (Codrops 2026) [V] https://tympanus.net/codrops/2026/07/10/the-sleepers-creating-an-atmospheric-webgl-experience-with-lightweight-techniques/
   - Inverted-hull black outlines (Solidify modifier, negative thickness, backface cull); fog injected via onBeforeCompile: world-Y threshold + noise texture (sampled, not procedural) + smoothstep to flat fog colour; horizon fog sphere; grayscale-to-colour reveal. Thesis: "strongest visual impact with simplest solutions".
7. **Kitchen configurator** (three.js forum) [V] https://discourse.threejs.org/t/kitchen-configurator-with-baked-lighting-you-can-still-recolour-runs-on-phones/97564
   - Lightmaps baked separate from colour; each light group = layer (normal + highlights images), summed with per-group weights in a patched MeshStandardMaterial; light switches are uniforms. Per-group box-projected env maps; loose props use AO in vertex colours.
   - 1K textures on mobile, WebP, meshopt; Lighthouse mobile 50 -> 88-91. PMREM shader compile froze 0.9 s - precompile at startup. "On iPhone GPU memory decides whether the tab survives."
   - Directly relevant: a baked-light layer per light source lets Paper Route flip lamps/dawn/night without re-baking.
8. **Belle Oaks district map** [V, partial] https://discourse.threejs.org/t/belle-oaks-an-8-gb-district-rebuilt-as-a-13-mb-3d-map-with-baked-light/97586 - materials swapped to MeshBasicMaterial keeping the baked map; shadows off; DPR capped 1.5; KTX2 loader ready.
9. **Elysium** [V, partial] https://discourse.threejs.org/t/elysium-the-most-beautiful-stylized-world-on-the-web/55541 - gradient fog, stylized sky/stars, swaying foliage, fluffy interactive grass, godrays, depth-foam water; water depth effect banded on some Android GPUs (depth texture format risk).
10. **Bruno Simon folio-2025** [U] https://www.awwwards.com/brunos-portfolio-case-study.html - whole world built in Blender, TSL/WebGPU with WebGL fallback; I could not verify its bake/lighting details (Medium mirror blocked 403). Repo: github.com/brunosimon/folio-2025.
11. **Coastal World (Merci-Michel, Awwwards SOTM Aug 2022)** [U] https://www.awwwards.com/coastal-world-by-merci-michel-wins-site-of-the-month-august-2022.html - stylized archipelago; article says water is split into 3 components; snippet truncated, rest unverified. Not attributed to anyone else.
12. **Active Theory / Lusion / Igloo Inc** [U] - Awwwards Igloo page (https://awwwards.com/igloo-inc-case-study.html) says WebGL UI + volume-data exporter + fluid sim; no lighting pipeline found. Active Theory publishes that post effects scale down/disable on weak devices (https://medium.com/@activetheory/neve-webgl-and-vr-d42a25856d67). Tiny Glade, Netflix-style stories, PlayCanvas showcase titles: not verified (PlayCanvas runtime lightmaps blog: https://blog.playcanvas.com/runtime-lightmap-generation-for-webgl).

## 2. Common recipes (cross-showcase)
- **Bake everything static in Blender Cycles**, 2nd UV channel, atlas-per-zone, shown with unlit/basic material (or lightMap slot). Lighting cost becomes ~0 on phone; this is the single biggest gap vs the failed "procedural textures on boxes + flat light" build.
- **Bake colour bleed and AO into the light layer**, not only direct light; denoise carefully (seam artefacts), bake big then downscale.
- **Separate light layers per source** (window sun, lamp, night) summed with uniform weights -> time-of-day and switchable lights without rebake.
- **Small realtime layer only where it sells**: specular glints/GGX on hero surfaces, live reflection on one floor plane (low-res, throttled/frozen on phone).
- **Drop normal maps** under baked light (Brice); put detail into albedo/baked AO/geometry bevels instead.
- **Palette/atlas + grade**: shared small colour atlas or LUT so the whole mood is one asset (Messenger); final painterly/filmic grade with vignette, grain, slight RGB split, bloom-lite.
- **Fog as art direction**: height fog with noise texture, horizon sphere, flat-colour distance fade (Sable, Sleepers, Elysium). Fake volumetrics = light-shaft cards/cones + dust particles masked to shafts.
- **Outlines** (inverted hull or depth/normal edge) fading with distance (Sable) for the illustrated read; optional Kuwahara-lite.
- **Hand-painted material detail**: dirt/edge-wear/decal cards baked into the atlas; trim sheets and leaf/paper cards; bevel every hard edge (catches light).
- **Asset delivery**: GLB + meshopt/Draco, KTX2 ETC1S/UASTC, 1K on mobile, chunked load, avoid concurrent loads (Safari), watch GPU memory.
- **Quality tiers + auto step-down**, remembered; DPR cap ~1.5; phone = baked only, reflections frozen.

## 3. Look targets per space [K unless noted; game refs are design references]
- **Rooftops at dawn**: Key = peach/apricot low sun against teal-violet shadow sky (A Short Hike / Sable dawn palettes). Long warm raking light, cool bounce in shadows, height-fog haze between building layers, silhouettes fading lighter with distance (atmospheric perspective per Sable [V] https://www.gamedeveloper.com/marketing/how-shedworks-refined-the-art-of-sable-in-pursuit-of-readability). Signature materials: tar-paper and gravel roofs, corrugated metal, brick parapets, rusty HVAC, water towers, pigeon coops, laundry lines. Hero props: water tower, antenna forest, a slatted chimney to thread.
- **Office**: Cool fluorescent teal-grey with warm desk-lamp pools (Severance-like, Little Nightmares-style depth of shadow, but brighter). Carpet tile, laminated desks, cubicle fabric, paper stacks, cork boards, blinds slicing window light into bars. Hero props: swinging desk fan, overflowing in-trays, ceiling vents and hanging lights to weave.
- **Library**: Warm amber reading lamps and dusty afternoon god-rays over deep brown/green (Tunic/Hogwarts-style cosiness, Unpacking warmth). Dark oak shelves, leather spines with gold tooling, brass rails, worn rugs, green banker lamps, floating dust in shafts. Hero props: tall ladder track, globe, card catalogue drawers, a spiral stair.
- **Laundromat**: Saturated neon-mint and pink fluorescent over checkerboard linoleum, night-street blue in the windows (Mirror's Edge clean colour blocking). Chrome washers with glass portholes (live reflection/spec hero), vending machine glow, folding tables, hanging lint, tumbling clothes. Hero props: spinning drum windows, colour-coded machines, a detergent pyramid to dive past.
- **Stairwell**: Vertical, institutional mint/ochre paint with cold bare-bulb pools and deep falloff (Inside's restrained palette + Little Nightmares shadow). Concrete steps with chipped edges, painted handrails, fire doors with wired glass, peeling numerals, dusty light shafts from landing windows. Hero props: swinging pendant bulb, central drop well, emergency exit sign (red/green accent).
- **Subway**: Tiled station walls (glossy cream/green subway tile with grout lines, dark stains), sodium-yellow and LED-white mixed lighting, train headlight as moving hard key (Lost in Random-like warm/cool split). Fog from brake dust, wet floor sheen, graffiti, ad posters peeling, turnstiles. Hero props: arriving train, platform columns, route map board.
- **Grandma's window at night**: Lowest-key, emotional payoff: deep indigo night, a single warm amber/tungsten lamp and TV-less glow, soft bloom (Unpacking / Tearaway-paper warmth; Paper Mario: Origami King's tactile paper finish). Crocheted blanket, floral wallpaper, wooden sill, ceramic cats, plants, lace curtain lit from behind. Hero props: the open window with tea cup and lace curtain, bird feeder, photo frames; paper-fibre texture on the dart itself catching the lamp.

## 4. Calibration reference
**Sable (Shedworks), any mid-distance desert frame** [V for technique: https://www.gamedeveloper.com/marketing/how-shedworks-refined-the-art-of-sable-in-pursuit-of-readability]: Close-behind camera, flat-shaded big shapes, thin dark outlines that fade with distance, soft cast shadows, per-biome distance fog and a tight palette (warm sand against one complementary blue). Why good: it is NOT texture-heavy; it reads rich because value structure (light/mid/dark planes), atmospheric perspective and a deliberate palette do the work, and detail is placed at silhouettes and edges. Paper Route should match this legibility first, then add surface richness on top (Tunic-like soft low-poly plus baked AO, or Short Hike palette discipline).
Second anchor if you want richer materials: Lost in Random / Little Nightmares interiors [K]: hand-sculpted props, strong single key light, heavy fog, dirty baked AO.

## Recommendations for Paper Route
1. Switch to a **baked-light pipeline**: Blender Cycles bake (Combined/diffuse+AO), 2nd UV set, per-room atlas, runtime MeshBasic/lightMap. Stop using procedural textures on plain boxes under flat lights.
2. **Model for light**: bevel all edges, add trim, thickness and clutter at prop scale; baked AO + colour bleed gives the "richly textured" read more than any texture map.
3. **Hand-paint/assemble ~6 shared trim and material sheets** (tile, wood, fabric, concrete, paper, metal) at 512-1K with dirt/edge wear; share across rooms to cap memory.
4. **Light layers per source** (sun, lamps, night, train headlight) as separate lightmaps with uniform weights, for the dawn-to-night arc without rebakes (kitchen configurator approach).
5. **Realtime extras limited to**: one live or frozen floor reflection (laundromat/library), GGX spec blend on hero props, animated dust/light-shaft cards, paper dart shading. Skip normal maps on baked surfaces.
6. **Fog and depth as art direction**: height/noise fog + horizon colour per space, far layers lighter and bluer, light shafts; this carries depth the way Sable does.
7. **Post stack, cheap**: filmic tone map + one LUT grade per space, gentle bloom, vignette, grain, slight chroma shift; optional Kuwahara-lite/outline only if phone budget allows. Palette discipline: 1 key hue + 1 complement per space.
8. **Asset delivery**: GLB + meshopt, KTX2 (ETC1S for lightmaps, UASTC for hero albedo), 1K max on mobile, chunk-load per space, no concurrent load bursts, cap DPR 1.5, budget GPU memory (~iPhone tab survival) and test a real iPhone, not only desktop.
9. **Quality tiers with auto step-down** (remember per device): High = reflections+SSAO+bloom; Mid = half-res lightmaps; Low = baked only. Precompile shaders/PMREM at load.
10. **Iterate on stills first**: render each space in Blender Cycles as a look target, approve, then match in-engine; build one space (stairwell or rooftops) as vertical slice before others.
11. **Hero props drive identity**: 2-3 memorable props per space with extra detail and a rim of light; keep the rest simple.
12. **Verify before trusting**: the unverified names (Bruno folio-2025 bake, Coastal World, Active Theory, Tiny Glade) need a follow-up read of their repos/posts if any is adopted as a benchmark.
