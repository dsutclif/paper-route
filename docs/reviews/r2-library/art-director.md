# R2 library look: art director review

Seat: art-director. Lines owned: 2 Material richness, 3 Lighting and mood. Judged on sheet-library-mid and sheet-library-low (844x390), against the anchors.

## Three concrete flaws (before any score)
1. **Crushed shadows and no value planes in the corridor (still 1, still 0, left banks everywhere).** The near shelf banks fall to near-black with no bounce, no lifted blue-green shadow and no readable spines. The scout target says "shadows never grey", "three value planes"; here it is bright centre strip, black walls, so the space reads as a tunnel, not a hall. The baked AO is doing the whole job and nothing is left to model the form.
2. **The window payoff is a flat clipped cream rectangle (still 3, still 4, still 2 far end).** No visible shaft with broken pillar shadows, no bloom edge falloff, no cool sky complement through the glass, and on low tier the shaft is a faint smear (still 3-low) and dust motes are gone (still 4-low). The hero light of the space has no structure, so "time of day is felt" fails.
3. **The dart is a flat untextured grey-white wedge with no shadow, no AO, no grade (every still).** It sits in front of the scene as a sticker: no fold shading, no paper grain, no rim light from the window, and it is lit differently from the world. It is the player's hero prop and the weakest-looking object in frame.

Further flaws (secondary): the books are the richest thing here, but tile as a repeated pattern (still 0, 1 spine runs repeat); shelf wood is a saturated orange-brown with little visible grain or bevel rim catching light; floor planks and the ceiling panels are uniform with no wear, stains or clutter; the back wall (still 4) is noisy green-grey speckle that reads as a texture sample, not plaster.

## Anchor ranking (best to worst)
1. **The 5** (Sable / Deguigne baked hall): one key, warm/cool split, shafts broken by pillars, fog planes, wear everywhere.
2. **This library**: clearly above the 3 in spine colour variety, baked contact darkness and a warm lamp/window key; it is a "mid 3" and not the 5 because of the three flaws above.
3. **The 1** (b-l.png): one tiled brick texture, flat gradient sky, no AO, no depth. The library beats it by a wide margin on every point.
Correct order: 5 > library > 1. The library sits between mid 3 and high 3 on material, mid 3 on light.

## Target points (library look target in showcase-scout)
Met: warm amber key versus dark brown; varied book colour blocks; tooling marks on the close-up spines (still 2); baked AO at shelf gaps; vignette present; carpet runner gives a colour accent.
Missed: cool complement in shadow; shaft with dust only inside it (mid tier only, barely); brass rail glints; visible grain at 0.3 m (still 2 shelf edge is smooth); wear/clutter every 1 m (floor and ceiling empty); light rim on bevelled edges; low haze; graded finish reads as default warm.

## Scores
- **2 Material richness: 3.0.** Evidence: book spines and gold-label covers (still 2) are convincing and stylized; shelf wood, floor, ceiling and wall are clean tiled surfaces with little grain, wear or bevel highlight; back wall is noise. Mid 3 for props, low 3 for architecture. Low tier loses the wall speckle and looks a little flatter (still 4-low).
- **3 Lighting and mood: 3.5.** Evidence: a single warm key and lamp pools do give direction and a clear colour key (better than a plain 3); but shadows are crushed, the window is clipped and structureless, no cool complement, shaft nearly invisible at low tier, and the grade is plain. A reviewer could name the single change to make it a 4, so high 3 at best.
Neither line is near 4.5, so no five-worst list is required.

## The three changes that would raise my lowest line (Material richness, 3.0) most
1. **Shelf and floor architecture: add bevel rim and grain.** Bake a 2-3 cm chamfer onto shelf uprights, shelf edges and floor skirting (geometry or baked normal into the lightmap), and add a dark-oak grain texture with a lighter worn edge stripe (about 30 percent lighter on the front lip of every shelf). Floor: two plank tones, scuff streaks along the aisle centre, a few stain decals. Roughly 10 percent extra baked-texture cost; the rim light on edges does more for richness than more book variety.
2. **Break the repetition with clutter per metre.** Add per-shelf variation: 1 in 6 shelves with leaning or stacked books, gaps, a lying book, loose papers; dust on the top edge of each shelf (lighter, baked); three or four hero props (ladder already there, add a globe, a reading lamp with a brass specular streak, a trolley of stacked books) spaced along the canyon. Re-randomise spine height and depth offset by 1-2 cm so the spine plane is not flat.
3. **Fix the window and shadow lift together (also raises line 3).** Lift shadow floor to about 6-8 percent with a cool teal-green ambient bounce (so black banks keep spine detail); build the window as a true volumetric-looking shaft (additive cone, two broken bars from shelf tops, visible on low tier too as a fixed cheap quad) with warm core and a cool sky tint at the glass edge; keep bloom to the window and lamp bulbs. Give the dart a matching baked shading: fold-crease gradient, soft contact shadow on the bottom-frame, slight warm rim from the window side.
