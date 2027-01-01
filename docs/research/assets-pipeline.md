# Paper Route - CC0 asset pipeline research (2027-01-01)
Verified live: Poly Haven API (IDs/URLs below were queried), ambientCG API v2, gltf-transform CLI 4.x `help` output, KTX-Software latest release v4.4.2. NOT verified (kenney.nl returns 403 to bots): Kenney kit contents - check in browser. Nothing downloaded.

## 1. CC0 picks
**Licences**: Poly Haven = CC0 (https://polyhaven.com/license); ambientCG = CC0 (https://docs.ambientcg.com/license/); Kenney = CC0 (https://kenney.nl/support). No attribution needed; keep a CREDITS.md anyway.

**Poly Haven API** (send a custom User-Agent; free, no key):
- List: `https://api.polyhaven.com/assets?t=textures|hdris|models` (+`&c=<category>`); info: `/info/<id>`; files: `/files/<id>`.
- Texture map URL: `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/<1k|2k|4k>/<id>/<id>_<diff|arm|nor_gl|nor_dx|rough|ao|disp>_<res>.jpg` (`arm` = AO/Rough/Metal packed R/G/B -> maps straight to glTF occlusionRoughnessMetallic; use `nor_gl` for three.js). Example: `.../jpg/2k/tarred_gravel/tarred_gravel_diff_2k.jpg` (3 MB).
- HDRI: `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/<id>_1k.hdr` (also `/exr/2k/<id>_2k.exr`).
- Model (glTF + `.bin` + `textures/`): `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/<id>/<id>_1k.gltf`; the `include` object in `/files/<id>` lists every sub-file URL (download them all, keep the relative `textures/` folder). Note: `.bin` URLs point at the 8k folder for every res - that's normal.
- Script tip: GET `/files/<id>`, walk `Diffuse["2k"].jpg.url` etc.

**ambientCG API**: `https://ambientcg.com/api/v2/full_json?type=Material&q=<term>&sort=Popular&limit=10&include=downloadData`; zip URL pattern `https://ambientcg.com/get?file=<AssetId>_<1K|2K|4K>-JPG.zip` (contains Color, NormalGL, NormalDX, Roughness, AmbientOcclusion, Displacement; use NormalGL).

**Textures by space** (Poly Haven ids unless noted; all exist in API):
- Dawn rooftop/street: roof tar/gravel `tarred_gravel`, `gravel_concrete`, `bitumen`; parapet/wall `brick_wall_001`, `red_brick_03`, `worn_brick_wall`, `painted_brick`, `brushed_concrete`, `concrete_wall_003`; metal `rusty_metal_02`, `corrugated_iron`, `painted_metal_shutter`; street `asphalt_02`, `worn_asphalt`, `concrete_pavement`; ambientCG `Asphalt033`, `Concrete034`, `Road012A`.
- Office: wall `painted_plaster_wall`, `white_plaster_02`, `grey_plaster`; floor `fabric_pattern_05`/`fabric_pattern_07` (carpet-like) or ambientCG `Carpet016` (beige carpet), `Carpet012`; ceiling `concrete_panels`; desk wood `wood_planks`/`laminate_floor`; paper ambientCG `Paper001` (white), `Paper002`, `Paper003`.
- Library: floor `oak_wood_planks`, `wood_floor`, `old_wooden_floor_01`; walls `plastered_wall_03`, `decrepit_wallpaper` (aged), ambientCG `Wallpaper001A`; leather `brown_leather`, `leather_red_02`; `book_pattern`.
- Laundromat: floor `blue_floor_tiles_01`, `floor_tiles_06`, `square_tiles`, `checkered_pavement_tiles`; walls `long_white_tiles`, `white_plaster_rough_01`; machines `metal_plate`, `box_profile_metal_sheet`.
- Stairwell: `painted_concrete`, `concrete_wall_007`, `concrete_floor_painted`, `stair_planks`, `rusty_metal_grid`, `peeling_painted_wall`.
- Subway: `anti_skid_tiles`, `rubber_tiles`, `dirty_tiles`, `worn_tile_floor`, `long_white_tiles`, `concrete_floor_worn_001`, `metal_plate_02`.
- Grandma's window: `yellow_plaster`, `clay_plaster`, `fabric_pattern_05` (curtain), `denim_fabric`, `quatrefoil_jacquard_fabric`, `wood_plank_wall`, `linoleum_brown`, `old_linoleum_flooring_01`.
- Paper/cardboard (ambientCG): `Paper001`, `Paper002`, `Paper003`, `Paper004`, `Paper005`, `Paper006`, `Cardboard002`..`006`.

**HDRIs** (Poly Haven; `evs_cap` = dynamic range):
- Dawn city/roof: `hotel_rooftop_balcony` (city skyline+ocean), `homecoming_center_rooftop` (Cape Town skyline), `rooftop_day`, `roof_garden`, `castel_st_angelo_roof`, `teufelsberg_roof`; pure dawn skies `kiara_1_dawn`, `pink_sunrise`, `misty_dawn`, `klippad_dawn_1/2`, `signal_hill_dawn`, `venice_dawn_1/2`, `durban_pier_dawn` (sun-low colour for lighting even if not city), `bethnal_green_entrance` (morning street), `urban_alley_01`, `urban_street_01/02`, `wide_street_01/02`, `stone_alley`.
- Interior office/library: `unfinished_office`, `blender_institute` (timber office), `reading_room`, `lythwood_room`, `old_room`, `small_empty_room_1..4`, `newman_lobby`, `irish_institute`, `hotel_room`; library-ish: `st_fagans_interior`, `combination_room`, `medieval_cafe`.
- Night: `rooftop_night`, `unfinished_office_night`, `modern_buildings_night`, `modern_evening_street`, `cobblestone_street_night`, `courtyard_night`, `rogland_moonlit_night`, `warm_restaurant_night`. Transit: `subway_entrance`, `metro_vijzelgracht`, `metro_noord`, `dresden_station_night`, `concrete_tunnel`.
- Use 1k `.hdr` for sky/IBL in runtime (PMREM); HDRIs only light the bake / reflections - do not show them as backdrop except dawn vista.

**Poly Haven models (interiors)**: `wooden_bookshelf_worn`, `Shelf_01`, `steel_frame_shelves_01/02`, `wooden_display_shelves_01`, `book_encyclopedia_set_01`, `decorative_book_set_01`, `stationery_supplies`, `binder_notebook`, `clipboard`, `metal_office_desk`, `classic_laptop`, `desk_lamp_arm_01`, `SchoolChair_01`, `SchoolDesk_01`, `WoodenChair_01`, `painted_wooden_chair_01`, `ArmChair_01`, `modern_arm_chair_01`, `Sofa_01`, `Rockingchair_01`, `vintage_day_bed`, `modern_ceiling_lamp_01`, `hanging_industrial_lamp`, `industrial_wall_lamp`, `vintage_oil_lamp`, `mantel_clock_01`, `wall_clock`, `vintage_telephone_wall_clock`, `vintage_radio_transceiver`, `potted_plant_01/02/04`, `calathea_orbifolia_01`, `planter_box_01`, `metal_trash_can`, `plastic_crate_02`, `wicker_basket_01`, `tea_set_01`, `ceramic_vase_01`, `exterior_aircon_unit`, `modular_pipes`, `modular_airduct_rectangular_01`, `street_lamp_01/02`, `hand_truck`, `planter_pot_clay`. Also laundromat: no washing machine in PH list - model it in Blender (box + drum ring).
**Kenney** (all CC0; unverified this run): City Kit Commercial (50 files, https://kenney.nl/assets/city-kit-commercial), City Kit Suburban (35+ models, glTF/OBJ/FBX, https://kenney.nl/assets/city-kit-suburban), City Kit Roads (90 files, v2.1 adds signs/traffic lights, https://kenney.nl/assets/city-kit-roads), Furniture Kit (https://kenney.nl/assets/furniture-kit), also Modular Buildings / Building Kit / Conveyor etc. Mirrors with same content: https://opengameart.org/content/city-kit-commercial and https://kenney-assets.itch.io/city-kit-roads. Kenney is flat-colour low-poly with one shared palette texture - perfect for distant skyline/street, too toy-like for hero close-ups.

## 2. Pipeline (Windows, Blender 5.2 at `C:\Program Files\Blender Foundation\Blender 5.2\blender.exe`, not on PATH)
**Install tooling**
- `npm i -g @gltf-transform/cli` (latest 4.5.1; Node 24 present). Needs `toktx` only for etc1s/uastc/`--texture-compress ktx2`.
- toktx: download `KTX-Software-4.4.2-Windows-x64.exe` from https://github.com/KhronosGroup/KTX-Software/releases/tag/v4.4.2 -> run installer (tick "add to PATH"); verify `toktx --version` in a NEW shell. (KTX 4.3+ also ships `ktx create`; gltf-transform 4.x still calls `toktx`.) Alt: `winget search KTX` unverified.
**Assemble by script** (`blender -b -P build_space.py -- --out office.blend`):
1. `bpy.ops.wm.read_factory_settings(use_empty=True)`; import: `bpy.ops.import_scene.gltf(filepath=...)` (PH/Kenney glTF; Kenney also has OBJ/FBX); put each import in a Collection; place via Python transforms from a JSON layout (positions in metres, Y-up->Z-up handled by importer).
2. Shell geometry: build walls/floor/ceiling from boxes (bmesh) with box-projected UVs at fixed texel density (e.g. 1 m = 1 UV tile of a 2K texture tiling 1-2 m); assign PBR material with Image Texture nodes (diff sRGB, `arm` Non-Color split to AO/Rough/Metal, `nor_gl` via Normal Map node).
3. Second UV set: for each baked object `me.uv_layers.new(name="UV_LM")`, set active, select all, `bpy.ops.uv.smart_project(angle_limit=radians(66), island_margin=0.003)` (or `bpy.ops.uv.lightmap_pack(PREF_CONTEXT='ALL_FACES', PREF_PACK_IN_ONE=True, PREF_MARGIN_DIV=0.2)`), ONE shared atlas per room (1024-2048 px). Keep original UV0 untouched. Walls: prefer merging the shell into one mesh before lightmap pack.
4. Lights: sun/area for window light + HDRI world (1k/2k exr); emission planes for lamps.
5. Bake (Cycles, CPU): `scene.render.engine='CYCLES'; cycles.device='CPU'; cycles.samples=256 (final 512); cycles.use_adaptive_sampling=True; adaptive_threshold=0.01; cycles.use_denoising=True; denoiser='OPENIMAGEDENOISE'; cycles.bake_type='DIFFUSE'` with `scene.render.bake.use_pass_direct=True; use_pass_indirect=True; use_pass_color=False` -> lightmap (lighting only, no albedo). Separate AO: `bake_type='AO'` (samples 128, distance ~1 m). Create target Image node (`bpy.data.images.new("LM_office",2048,2048,float_buffer=True)`), select it as active node in every material and set the bake UV as active render UV, `bake.margin=8` (px; `margin_type='EXTEND'`), `bake.use_clear=True`, then `bpy.ops.object.bake(type='DIFFUSE')`. Save float as EXR (keep) and an sRGB PNG/JPG for runtime (LDR lightmap is OK for a stylised look; bake with the scene colour management "Standard").
   - Denoise caveat: Cycles bake denoise behaviour differs by version; if noisy, bake at 512 spp then denoise the saved image with OIDN (compositor Denoise node in a headless script, or `oidnDenoise.exe`). Verify in 5.2 on a small test.
   - Time estimates (mid-range 8-core CPU, 2048^2, one room ~2-5k tris shell + props, 256 spp): ~3-10 min lightmap, ~1-3 min AO; 4096^2 or 512 spp = 4x. Budget ~15 min/room incl. overhead; run as background task. Bake only static props; hero props can use 512^2 AO-only.
6. Export: `bpy.ops.export_scene.gltf(filepath='office.glb', export_format='GLB', export_apply=True, export_texcoords=True, export_normals=True, export_tangents=False, export_image_format='AUTO', export_cameras=False, export_lights=False, export_yup=True)`. The exporter does NOT export lightmaps: export lightmap PNG separately and in three.js set `mat.lightMap = tex; tex.channel = 1` (UV set 2, three >=r152) and `mat.lightMapIntensity`; AO likewise `mat.aoMap` with `tex.channel=1`. (Alternative: the exporter's "glTF Material Output" custom group -> occlusionTexture on UV1 with `texCoord:1`; but that carries one greyscale channel only.) Join meshes per material to cut draw calls.
**gltf-transform** (confirmed flags from `help` 4.x):
- Quick all-in-one: `gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 2048 --simplify false`. (`--texture-compress ktx2` also valid -> calls toktx.)
- Step form (recommended, max control): 
  `gltf-transform dedup in.glb a.glb` ; `gltf-transform weld a.glb b.glb` ; `gltf-transform resize b.glb c.glb --width 2048 --height 2048` ;
  `gltf-transform uastc c.glb d.glb --slots "{normalTexture,occlusionTexture,metallicRoughnessTexture}" --level 2 --rdo --rdo-lambda 1 --zstd 18 --resize 2048` (high quality for normals/ARM) ;
  `gltf-transform etc1s d.glb e.glb --slots "{baseColorTexture,emissiveTexture}" --quality 160 --compression 2` (small; ~6-10x smaller VRAM/disk) ;
  `gltf-transform meshopt e.glb final.glb --level high`.
- `gltf-transform inspect final.glb` shows sizes/VRAM. Runtime: three.js `GLTFLoader.setMeshoptDecoder(MeshoptDecoder)` + `KTX2Loader.setTranscoderPath('/basis/').detectSupport(renderer)` (copy `three/examples/jsm/libs/basis/`). Normal maps: prefer UASTC (ETC1S makes blocky normals). Lightmaps: UASTC or etc1s q~200 (banding in dark gradients - test).
- Budget: target <=25 MB per space on the wire; 2K textures for room shell tiles, 1K props.

## 3. Stylised look on scanned PBR
- Texel density: pick one (e.g. 256-512 px/m for shell, 512-1024 px/m for hero props <2 m from camera; a dart flies fast so most surfaces are seen at speed - 256 px/m with mip+anisotropy is plenty). Keep constant across modular pieces (texel-density checks in Blender: Texel Density addon, or compute `area_uv/area_3d`).
- Colour simplification: grade every albedo to a shared palette - desaturate 20-30%, compress value range, remove baked shadows (ambientCG/PH already de-lit), multiply by a per-space tint in shader (`uTint`), snap hues to ~6 per space. Stylised = flat-ish large shapes + rich micro-texture: keep roughness/normal detail, cut albedo noise with a low-pass/`mix(albedo, blur, 0.4)`.
- Lighting carries the style: baked warm/cool split lightmaps, strong window light shafts, coloured AO (tint shadow toward blue/purple), cheap fog gradient, slightly toon-stepped rim; dawn = low warm key + cool fill + tilt-shift/DoF + bloom + grain.
- Trim sheets / atlases: one 2K "trim" per space (baseboard, skirting, door frame, metal edge, wood grain strips) sampled by UV strips so modular walls share 1 material; one 2K "props atlas" for small items. Fewer materials -> fewer draw calls + fewer KTX2 files.
- Edge wear: bake curvature (Blender Geometry node "Pointiness" or bevel-normal bake) into vertex colours/second channel, then `albedo = mix(albedo, edgeColor, curvature*wear)` and roughness down on edges; in three via `onBeforeCompile` or bake into the AO/lightmap texture.
- Triplanar for modular buildings: world-space triplanar blend of brick/plaster/concrete in a custom shader (`three-custom-shader-material` or `onBeforeCompile`) - no UV authoring, seamless across kit pieces; use 3 texture fetches, snap to world-grid 1 m tile; fall back to baked UVs only on hero walls. Add macro-variation: second large-scale noise tint (0.05 m^-1) to hide tiling; height-blend dirt at base (`smoothstep` on world Y).
- Decals: three.js `DecalGeometry` (examples/jsm/geometries) or flat quads with `polygonOffset` for posters, stains, cracks, signs, tape, puddles; use ambientCG/PH `decal`-like textures (PH category "decals" via `/assets?t=textures&c=decals` unverified) or author 512 px alpha atlases. 
- Outline/fold accents optional: inverted-hull outline on hero props only; skip on environment.

## 4. Paper dart
- Classic dart (A4 letter-size, 210x297 mm): fold length ~ 297/2 ... final plane ~ 27-28 cm long, ~ 10-11 cm wingspan (each wing ~5 cm wide at the rear, wings folded flat down from the central keel), keel depth ~ 3-4 cm at the rear tapering to 0 at the nose, nose angle ~ 25-30 deg full (sharp point), wing trailing edge square-cut ~ 90 deg at rear, wings dihedral ~ 10-20 deg when in flight. Build as ~300-600 tris: 2 mirrored wing quads (each 2 triangles along a central crease) + 2 keel panels; model flat-shaded, slight 1-2 mm thickness (solidify) so edges catch light.
- Construction (for accurate mesh): rectangle -> centre fold -> fold both top corners to centreline (nose triangle) -> fold new edges in again to centreline -> fold in half along centreline -> fold wings down parallel to keel. Model in Blender from these steps: bmesh triangle strip with per-panel planes; or just draw points by hand.
- Texture: ambientCG `Paper001` (clean white), `Paper003`/`Paper004` for fibre/tooth variants; cardboard `Cardboard002`.. for brown kraft; use 1K KTX2. Add printed lines/stamps via small decal atlas (ruled lines, handwriting) for storytelling (Grandma's letter). Use `Paper00x` Displacement as bump only (no true displacement) and set roughness ~0.8-0.9, `sheen` slightly, plus `transmission`-free thin-surface fake: `emissive` = baseColor*0.05 on back-lit surfaces for translucency (cheap: `material.onBeforeCompile` adding `max(0,-dot(N,L))*0.15*baseColor`).
- Creases: (a) geometry - true fold edges with a 1-2 mm bevel; (b) a baked "crease" map: bake curvature/AO on the dart (concave = darker, convex = light ridge), UV0 layout in Blender unfolded flat as the real sheet (so texture/fibres continue across folds); (c) add a normal-map crease: paint/gen thin dark 2-px lines along fold lines plus a soft 10-20 px gradient on each side, as a blue-channel-tilted normal; (d) extra fine random micro-creases from a noise; (e) crisp edge highlight via `fresnel`-like rim on fold edges. Flat-shading + vertex normal split at folds achieves 80% at zero cost.
- Motion readability: add a slight paper flutter (vertex shader twist of wing tips +/-3 deg, 8-12 Hz) and a soft trail ribbon; first-person view mostly shows nose + inner wing tops at screen bottom, so detail the nose and the two top wing faces at 2K.

## Recommendations for Paper Route
1. Keep everything CC0 from Poly Haven + ambientCG; script downloads via their JSON APIs into `assets/raw/` (gitignored) with a `manifest.json` of ids+URLs+licence; regenerate, do not commit raw scans.
2. Use 1K for props / 2K for room shell+dart; ship KTX2 (UASTC for normal/ARM/lightmap, ETC1S for base colour) + meshopt; target <=25 MB per space, lazy-load spaces.
3. Install `toktx` (KTX 4.4.2 Windows x64) and `@gltf-transform/cli` first; write `npm run optimize` using the step form above.
4. Bake lightmap + AO per room into one atlas (UV2, 1024-2048), LDR PNG -> UASTC; handle in three via `lightMap`/`aoMap` with `texture.channel = 1`; hero moving props get AO-only/baked probes.
5. Unify the look with one palette-grade pass on albedo, strong baked light colour (warm key/cool fill), fog gradient, bloom + grain, rather than hand-painting textures.
6. Build spaces from modular shell + trim sheet + triplanar shader; use Kenney City Kit Commercial/Suburban only for distant skyline/street dressing (CC0 flat colours), PH models for hero interior dressing.
7. Poly Haven lacks washing machine/subway car/stair kits - model those few hero props in Blender (simple boxes with bevels, 1K trim/`metal_plate_02`).
8. Use HDRI-lit bake only (do not stream HDRIs to runtime except a 1k sky); dawn vista sky from `kiara_1_dawn`/`pink_sunrise`, city backing from `hotel_rooftop_balcony` or `homecoming_center_rooftop`.
9. Paper dart: 300-600 tri flat-shaded mesh unfolded in UV to a real A4 sheet, `Paper001` 1K albedo + baked crease/curvature normal; fibre tooth via tiling detail normal.
10. Use edge-wear from baked curvature + decals (stains, posters, cracks) for richness at small cost; limit unique materials per space to ~8-12.
11. Do a single look-test still first (below) before committing to the full pipeline; run a 2-room smoke test of bake time on this PC to refine the estimates.
12. Keep a CREDITS.md (not required by CC0 but cheap goodwill) and record each asset's source URL in the manifest.

**First 12 assets for the look-test still (one interior + one dawn rooftop)**
1. HDRI `reading_room` (interior light) - 1k hdr
2. HDRI `hotel_rooftop_balcony` (dawn rooftop backdrop; fallback sky `kiara_1_dawn`) - 2k exr
3. Tex `oak_wood_planks` 2k (library floor)
4. Tex `plastered_wall_03` 2k (interior wall)
5. Tex `tarred_gravel` 2k (roof surface) + `worn_brick_wall` 2k (parapet)
6. Tex ambientCG `Paper001` 2K (dart + desk papers)
7. Model `wooden_bookshelf_worn` 1k
8. Model `book_encyclopedia_set_01` + `decorative_book_set_01` 1k
9. Model `metal_office_desk` 1k + `desk_lamp_arm_01` 1k
10. Model `painted_wooden_chair_01` 1k (or `SchoolChair_01`)
11. Model `exterior_aircon_unit` 1k + `planter_box_01` 1k (roof dressing)
12. Tex `brushed_concrete` 2k (roof slab/chimney) - Kenney City Kit Commercial skyline buildings as bonus distant row.
