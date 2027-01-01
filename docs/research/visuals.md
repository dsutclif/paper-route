# Visual quality and art direction research (2027-01-01)

Scope: 2.5D side-view paper-dart flyer, Three.js/WebGL2, 60 fps on phone browsers. About 14 lookups. Items marked (exp.) are engineering judgement or general industry practice, not confirmed by a fetched source.

## 1. Findings

### Art direction: what acclaimed games actually do
- **Layered depth with muted backgrounds (Alto's Odyssey).** Background layers use a more muted palette than the foreground, so parallax reads clearly ([Dice](https://www.dice.com/career-advice/altos-odyssey-winning-mobile-game)). The sequel pushed "brighter, bolder" colour and stronger variation between environments and obstacles ([Game Developer](https://www.gamedeveloper.com/business/road-to-the-igf-team-alto-s-i-alto-s-odyssey-i-)). The sky is a static, non-tiling layer, so it can carry a gradient while other layers scroll in front ([itch.io dev thread](https://itch.io/post/5894019)). Takeaway: sky gradient as one full-screen quad driven by a time-of-day uniform; everything else is shaded silhouettes.
- **Colour as structure (Gris, Monument Valley).** Gris maps one dominant hue per chapter to a grief stage ([Plitch](https://blogs.plitch.com/en/blog/interview-with-nomada-studio)); technical director Adrian Cuevas: colours are the most important thing. Monument Valley palettes came from freeform tweaking; Ken Wong printed every screen and pinned them to a wall as a colour script ([Creative Bloq](https://www.creativebloq.com/computer-arts/making-monument-valley-71412213)). Takeaway: one zone = one dominant hue + one accent, reviewed as a contact sheet of all screens.
- **Readability over fidelity (Sable, Ori).** Sable kept outlines and built depth from layered lighting, fog and lines because flat shading left few other tools ([Game Developer](https://www.gamedeveloper.com/marketing/how-shedworks-refined-the-art-of-sable-in-pursuit-of-readability)). Its weakness: at night the palette flattens and distant mountains go semi-transparent ([PC Gamer](https://www.pcgamer.com/au/sable-review/)), a warning for dusk/night zones. Ori was hand-lit per asset and readability always served gameplay ([Airborn Studios](https://airborn-studios.com/projects/ori), [Moon Studios/MCV](https://www.mcvuk.com/development-news/unity-focus-making-ori-and-the-blind-forest/)).
- **Paper as a real material (Tearaway).** Media Molecule built and concept-ed everything from real paper: creasing, bending, tearing; paper stopped being "low poly style" and became a legitimate honest material ([PocketGamer](https://www.pocketgamer.biz/unfolding-story-the-making-of-tearaway/), [Game Informer](https://gameinformer.com/b/news/archive/2013/03/28/media-molecule-talks-about-crafting-the-world-of-tearaway.aspx)). Takeaway: the plane's fold creases and the world's paper-like finishes should share one material language.
- **Pixel-first craft and cohesion (Unpacking).** Art, level design and narrative were inseparable; everything was drawn first and placed directly ([Game Developer](https://gamedeveloper.com/design/intimacy-from-the-inanimate-in-house-moving-puzzler-unpacking)). Takeaway: author props to a fixed size and camera, not as generic kit.
- Not found with usable detail: Cocoon, Lost in Play, Hades, Tunic, Sky (searches returned nothing technical). Treat any claims about them as unsourced.

### Lighting
- **Inside/Limbo: hand-placed fake lighting beats real lighting for a fixed camera.** Playdead's lighting article: no global illumination or automated AO; bounce light, specular, rim light, AO and cast-shadow decals are hand-placed; shadows under the Boy are decals that move with the torch because point-light shadows were too expensive; cookies added texture to simple scenes; a cube-map reflection was positioned to match a bright area; detail was scaled by distance from the fixed camera ([Playdead](https://blog.playdead.com/articles/the_lighting_of_inside/lighting_of_inside.html)). Full GDC 2016 "Low Complexity, High Fidelity" slides exist on GDC Vault (not read).
- **Baked light for cheap hardware.** Little Nightmares VR relied mostly on baked lighting (Bakery) and used a second lighting pass to direct gaze, building areas like small sets ([80.lv](https://80.lv/articles/how-little-nightmares-vr-is-powered-by-unity-lighting-and-spatial-design)). Ori: Will of the Wisps painted light masks onto surfaces ([TheGamer](https://www.thegamer.com/ori-and-the-will-of-the-wisps-artists-hand-painted-30000-light-maps/)).
- For a side camera the scene is effectively a stage: bake AO and light direction into vertex colours/textures in Blender, keep only a few dynamic cues (plane rim light, moving lamp glow).

### Post-processing on phones
- Arm: bloom, AA and DoF are off-chip, bandwidth-heavy effects on tile-based GPUs; grading/tonemapping can stay on-chip; render at the lowest acceptable resolution; Nordeus stored a bloom mask in a texture alpha and kept nearly no-bloom performance ([Arm slides](https://community.arm.com:443/cfs-file/__key/communityserver-blogs-components-weblogfiles/00-00-00-20-66/siggraph2015_2D00_mmg_2D00_marius_2D00_slides.pdf), [Arm GDC18](https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/post-processing-effects-for-mobile-at-gdc18)). Three.js UnrealBloomPass runs poorly on weak GPUs (~20 fps on an Intel laptop in one thread) ([three.js forum](https://discourse.threejs.org/t/unrealbloompass-poor-performance-on-macos-safari-with-intel/42606)). pmndrs postprocessing advises antialias/stencil/depth off on the main renderer and doing AA as a pass ([pmndrs](https://github.com/pmndrs/postprocessing)).
- Draw calls: merge static geometry plus vertex colours took one case from 387 to 42 draws (10 to 30 fps on mobile); aim under ~100 visible draws ([three.js forum](https://discourse.threejs.org/t/what-are-your-best-practices-for-keeping-three-js-scenes-performant-on-mobile-devices/95775)). Atlasing only helps if meshes drop their extra material slots.

### Not confirmed by sources (exp.)
Camera look-ahead/zoom/shake, plane animation, UI/diegetic type, and audio layering recommendations below come from standard practice and the listed games' general reputation; I found no fetched source quantifying them.

## 2. Recommendations by topic (exp. unless cited above)

- **Shape and value:** plane = brightest, warmest, highest-contrast object, always on the same value band (paper white vs mid-value background). Hazards = a single dark-or-saturated accent family (e.g. red-orange) plus motion (fans spin, lamps swing). Backgrounds desaturate and lighten with distance (aerial perspective), per Alto.
- **Zones and time of day:** 6 palette "keys" (dawn, day, golden hour, dusk, night, indoor-warm). Drive sky gradient, fog colour, rim colour and LUT from one time value; interpolate between keys.
- **Depth:** 4-6 parallax layers (sky, far skyline, mid buildings, gameplay plane, 1-2 near foreground blurs/silhouettes). Fog ramp per layer via vertex colour or a per-layer tint uniform, not real fog.
- **Particles:** instanced points/quads, cap ~300 live: dust motes in window light, paper scraps, a few pigeons as sprite sheets, rain streak quads. Light shafts: 2-3 additive soft quads with gradient texture, slowly drifting.
- **Windows as transitions:** short screen-space wipe through the window frame (stencil-less: a masked quad), colour key swap from outdoor to indoor LUT over ~0.4 s.
- **Material cues:** paper translucency = fake with a back-light tint term (wrap lighting + warm tint where thin), no real SSS. Glass = additive fresnel quad with a baked env-map strip. Edge wear and AO baked into textures. Triplanar only for props with unwrapped procedural materials; otherwise UV.
- **Camera:** look-ahead offset proportional to plane velocity (smooth damp, ~0.25 s), slight FOV/zoom-out with speed, shake only on hits (short, decaying, 2-4 px), banking camera roll of 1-2 degrees.
- **Plane animation:** tail-flex on pitch changes, wing flutter on dives (vertex-shader or 3-bone rig), bank with turn rate, crumple on death by morph target or shader fold amount, then tumble with paper-scrap particles. Obstacles: squash/stretch on impact, fans with motion-blur fake (fan blade alpha streak), lamps with pendulum secondary motion.
- **UI:** diegetic handwriting/stamps/postmarks for score, zones ("Postmarked: Laundromat"), paper-card menus with slight rotation and drop shadow; consistent tap animations (squash 0.9 to 1.05); UI polish is the cheapest commercial-feel multiplier.
- **Audio:** layered adaptive music (pad always, rhythm layer when near hazards, melody by zone), procedural WebAudio wind whoosh scaled by speed, filtered low-pass when indoors, paper rustle on banking, dull thud + scrape on death. Audio hides many visual rough edges.

## 3. Verdict table (mobile web)

| AAA / acclaimed-game technique | Verdict | How |
|---|---|---|
| Real-time PBR with IBL on all assets | Fake cheaply | Bake lighting/AO into vertex colour + one atlas; MeshBasic/Lambert-style custom shader with ramp |
| Real-time shadows | Skip | Blob/decal shadows (Inside approach) |
| Baked lightmaps | Use | Blender bake, 1-2 atlases of 1024-2048 |
| Gradient/ramp (toon) shading | Use | 1D ramp texture, time-of-day swap |
| Matcap | Use for props | Cheap, fixed camera hides its limits |
| Normal-mapped sprites | Fake | Only on 2-3 hero surfaces; else bake detail into albedo |
| Rim light | Use | Fresnel term in shader, on plane and hazards |
| Volumetric fog / god rays | Fake cheaply | Additive light-card quads, layered fog tint |
| Emissive windows | Use | Emissive atlas region, no bloom needed |
| Light cookies | Use | Gobo textures on additive quads, or baked |
| Full-res bloom | Skip | Half/quarter-res single pass, or baked bloom quads; disable on low tier |
| LUT colour grading | Use | One 3D/2D LUT in a final pass (or fold into material for zero extra pass) |
| Vignette / grain | Use | Folded into final pass, very subtle |
| Chromatic aberration | Fake | Tiny, only on damage flashes |
| Depth of field | Fake | Pre-blurred near/far layer textures, not a pass |
| SSAO / SSR / TAA | Skip | Baked AO, env-map strip for glass |
| Motion blur | Fake | Streak quads on fast objects, speed lines |
| Real paper SSS | Fake | Wrap + warm back-light tint |
| Particle weather | Use | Instanced quads, capped |

## 4. Recommended asset pipeline

1. **Blender 5.2 script:** build kit modules (window, shelf, book, lamp, fan, roofs) from primitives with fixed scale anchors; bevel, then bake AO + directional light + colour-ID to vertex colours or a 2048 atlas. One material per atlas.
2. **Procedural textures on device (canvas):** paper grain/fibre noise, cardboard, stamps/postmarks, handwriting via a web font, sky gradient and star field, light-shaft gradients. Generate once at load into a small number of power-of-two canvases.
3. **CC0 sources:** Poly Haven and ambientCG for a few seed tiles (plaster, brick, wood, paper, fabric) downsampled to 512 and baked into the atlas; HDRI not needed at runtime (bake one env strip).
4. **Export:** glTF with Draco/meshopt + KTX2/Basis textures; merge static meshes per zone chunk; use InstancedMesh for repeated books/fan blades/lamps.
5. **Runtime:** custom ShaderMaterial (ramp + rim + fog tint + time-of-day uniforms), one LUT/vignette/grain final pass, half-res optional bloom behind a quality tier, dynamic resolution scale to hold 60 fps.

## 5. Pitfalls
- Bloom on every frame at full res: the most common phone killer (Arm, three.js forum).
- Extra material slots left on atlased meshes: multiplies draw calls.
- Night zones going flat (Sable's lesson): keep a value range and a rim/emissive accent so hazards stay readable.
- Too many parallax layers with overdraw: large transparent quads cost fill rate; keep layers opaque where possible and budget overdraw to ~2x.
- Colour-only hazard coding: add shape/motion cue for accessibility.
- Over-realistic materials fighting stylisation (Tearaway's lesson: one coherent paper language beats mixed realism).
- Per-asset hand lighting (Ori) does not scale to a small team; script it.
- Unverified: exact Alto/Ori/Inside numeric parameters were not found; prototype and measure on a real mid-range phone.
