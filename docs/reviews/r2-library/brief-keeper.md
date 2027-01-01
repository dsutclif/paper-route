# R2 library look: brief keeper (veto) review

Seat lines: 8 Brief fidelity; 2 and 3 as they bear on "rich, realistic, stylized". Judged from sheet-library-mid/low and b-l.png at phone size.

## Three flaws (before any score)
1. **The dart does not read as a foldable paper dart** (all ten frames, bottom centre). It is a flat, near-white, unshaded triangle with faint crease lines, no keel or wing thickness, no shadow and no light response, in a scene lit warm and amber. It sits as a pale wedge over about 15-20% of the frame. The brief asks for "a plane based on a real paper plane shape you could actually fold". This reads as a UI cursor, and it is the player's main object.
2. **Shadow sides crush to near-black** (still 1 both tiers, left and right shelf masses; still 0 far shelf ends). Dead masses with no bounce and no cool complement. The brief asks for "rich visual landscape with realistic finishes". This is a missing value plane, not moody richness. The anchor wants shadows that are never grey or black, and a cool complement.
3. **Obstacles are not authored or legible** (stills 0, 1, 3). Books, the brief's named obstacle, are all wallpaper on shelf walls. The only distinct hazards are a beam across still 1 and stacked books at the far end. Spines repeat in the same colour blocks. Nothing tells a flier "this book sticks out, avoid it". The brief says "indoor objects like books create obstacles to fly around".
Also noted: window and shaft blow out to flat white rectangles (stills 3, 4); the still-4 wall is speckled noise, not plaster; low and mid tiers are nearly identical.

## Anchors ranked
5 (Sable / Brice baked hall) > this library > 1 (b-l.png). The library is clearly above the 1. It has real bevelled shelves, baked AO between books, a warm key, a distance falloff and a graded finish. It is well below the 5, which has a composed focal light, three value planes with haze, and wear in every patch. Here the shadow plane is black and the haze is almost absent. Ranking matches the rubric; the panel is not discarded.

## Scores
- **8 Brief fidelity: 3.0.** Met on this slice: first-person view from the letter's nose, with the dart in view (the brief allows this). A rich, stylized, textured interior with books is a real step up from the 1. Not yet shown or checkable: left/right plus up/down steering, the city (no exterior or skyline at all), indoor/outdoor alternation, windows as obstacles, and smooth mobile play. Facts (9.3 MB, 25 MB textures, 142k tris) are on budget. The dart is not credibly a folded dart (flaw 1), and books-as-obstacles are undefined (flaw 3). No decision reinterprets the brief; this is not a veto, but the line is not a 4 yet.
- **2 Material richness: 3.5.** Oak grain, book cloth with gold label blocks, carpet and brass hang together and are stylized, and the close-up (still 2) holds at 0.3 m. Held back by the repeated spine vocabulary, noisy plaster and a flat paper dart. Reads above a mid-3, short of a commercial screenshot.
- **3 Lighting and mood: 3.5.** One warm key with falloff against deep brown, with a lamp and a window, gives a clear library mood, and it beats the 1 by a wide margin. Missing: a cool complement, any readable light shaft (dust motes only faint in still 4), lifted shadows, a window with detail or bloom shape. The target in the scout doc asks for shafts and lamp pools; the lamp pools barely show.

## Three changes that would raise the lowest line (8) most
1. **Rebuild the dart as a real folded-dart mesh**: a centre keel crease, two wings with a dihedral, slight thickness, a visible fold shadow, a warm-lit side and a cool-shadow side, off-white paper with fibre grain plus an address ink mark. Scale it down about 25% so it covers under 12% of the frame. Use the same baked light as the room so it sits in the scene.
2. **Author the book obstacles**: a handful of tall protruding or fallen books and stacks with distinct saturated, high-contrast covers per act, placed so the safe air is plain and the hazard is readable. Lower spine-colour variety on the passive shelves. This makes the brief's "books create obstacles" true on the still.
3. **Lift shadow sides with a cool bounce**: add a teal-green ambient and bounce term in the bake so the shadow planes keep detail (the darkest value about 8-10% luminance, not 0). Add one visible window shaft with dust and a graded window bloom, so the lighting gives three value planes and a warm/cool split.

Not testable here, so keep open at later reviews: the 2-axis steering feel, the city exterior acts, and the indoor/outdoor alternation. The library look alone cannot earn line 8 above 3.5 until those exist in stills.
